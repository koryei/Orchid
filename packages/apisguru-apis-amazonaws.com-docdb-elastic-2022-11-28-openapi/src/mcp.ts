/**
 * Semantic MCP server for Amazon DocumentDB Elastic Clusters (2022-11-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DocDbElasticClient,
  type Auth,
  type CreateClusterRequest,
  type CreateClusterSnapshotRequest,
  type JsonObject,
  type RestoreClusterFromSnapshotRequest,
  type TagResourceRequest,
  type UpdateClusterRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of the Elastic DocumentDB resource.");

const authTypeSchema = z
  .enum(["PLAIN_TEXT", "SECRET_ARN"])
  .describe("Authentication type for the Elastic DocumentDB cluster.");

const tagMapSchema = z
  .record(z.string().min(0).max(256))
  .describe("Tags as a map of tag name to tag value.");

const clientTokenSchema = z
  .string()
  .describe("Idempotency token for the Elastic DocumentDB cluster operation.");

const maintenanceWindowSchema = z
  .string()
  .describe("Weekly maintenance window in UTC, formatted ddd:hh24:mi-ddd:hh24:mi.");

const shardCapacitySchema = z.number().int().describe("Capacity of each shard in the cluster.");

const shardCountSchema = z.number().int().describe("Number of shards in the cluster.");

const subnetIdsSchema = z.array(z.string()).describe("Amazon EC2 subnet IDs for the cluster.");

const vpcSecurityGroupIdsSchema = z
  .array(z.string())
  .describe("EC2 VPC security group IDs for the cluster.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of entries to receive in the response.");

const nextTokenSchema = z
  .string()
  .describe("Opaque pagination token from a previous truncated response.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DocDbElasticClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DocDbElasticClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: DocDbElasticClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: DocDbElasticClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DocDbElasticClient {
  if (sharedClient === null) {
    sharedClient = new DocDbElasticClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: DocDbElasticClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCluster",
    description: "Creates a new Elastic DocumentDB cluster and returns its Cluster structure.",
    method: "POST",
    path: "/cluster",
    inputSchema: z.object({
      adminUserName: z.string().min(1).max(63).describe("Administrator user name."),
      adminUserPassword: z
        .string()
        .min(8)
        .max(100)
        .describe("Administrator password, 8 to 100 printable ASCII characters."),
      authType: authTypeSchema,
      clientToken: clientTokenSchema.optional(),
      clusterName: z.string().min(1).max(63).describe("Name of the new cluster."),
      kmsKeyId: z.string().describe("KMS key identifier used to encrypt the cluster.").optional(),
      preferredMaintenanceWindow: maintenanceWindowSchema.optional(),
      shardCapacity: shardCapacitySchema,
      shardCount: shardCountSchema,
      subnetIds: subnetIdsSchema.optional(),
      tags: tagMapSchema.optional(),
      vpcSecurityGroupIds: vpcSecurityGroupIdsSchema.optional(),
    }),
    handler: (input, client) => client.createCluster(input as CreateClusterRequest),
  }),
  defineTool({
    name: "CreateClusterSnapshot",
    description: "Creates a snapshot of a cluster.",
    method: "POST",
    path: "/cluster-snapshot",
    inputSchema: z.object({
      clusterArn: arnSchema.describe("ARN of the cluster the snapshot is taken from."),
      snapshotName: z.string().min(1).max(63).describe("Name of the snapshot."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) =>
      client.createClusterSnapshot(input as CreateClusterSnapshotRequest),
  }),
  defineTool({
    name: "DeleteCluster",
    description: "Deletes an Elastic DocumentDB cluster.",
    method: "DELETE",
    path: "/cluster/{clusterArn}",
    inputSchema: z.object({ clusterArn: arnSchema.describe("ARN of the cluster to delete.") }),
    handler: (input, client) => client.deleteCluster(input.clusterArn),
  }),
  defineTool({
    name: "GetCluster",
    description: "Returns information about a specific Elastic DocumentDB cluster.",
    method: "GET",
    path: "/cluster/{clusterArn}",
    inputSchema: z.object({ clusterArn: arnSchema.describe("ARN of the cluster to read.") }),
    handler: (input, client) => client.getCluster(input.clusterArn),
  }),
  defineTool({
    name: "UpdateCluster",
    description:
      "Modifies an Elastic DocumentDB cluster, including administrator credentials, maintenance window and shard sizing.",
    method: "PUT",
    path: "/cluster/{clusterArn}",
    inputSchema: z.object({
      clusterArn: arnSchema.describe("ARN of the cluster to update."),
      adminUserPassword: z.string().min(8).max(100).optional(),
      authType: authTypeSchema.optional(),
      clientToken: clientTokenSchema.optional(),
      preferredMaintenanceWindow: maintenanceWindowSchema.optional(),
      shardCapacity: shardCapacitySchema.optional(),
      shardCount: shardCountSchema.optional(),
      subnetIds: subnetIdsSchema.optional(),
      vpcSecurityGroupIds: vpcSecurityGroupIdsSchema.optional(),
    }),
    handler: (input, client) => {
      const { clusterArn, ...body } = input;
      return client.updateCluster(clusterArn, body as UpdateClusterRequest);
    },
  }),
  defineTool({
    name: "DeleteClusterSnapshot",
    description: "Deletes an Elastic DocumentDB snapshot.",
    method: "DELETE",
    path: "/cluster-snapshot/{snapshotArn}",
    inputSchema: z.object({ snapshotArn: arnSchema.describe("ARN of the snapshot to delete.") }),
    handler: (input, client) => client.deleteClusterSnapshot(input.snapshotArn),
  }),
  defineTool({
    name: "GetClusterSnapshot",
    description: "Returns information about a specific Elastic DocumentDB snapshot.",
    method: "GET",
    path: "/cluster-snapshot/{snapshotArn}",
    inputSchema: z.object({ snapshotArn: arnSchema.describe("ARN of the snapshot to read.") }),
    handler: (input, client) => client.getClusterSnapshot(input.snapshotArn),
  }),
  defineTool({
    name: "ListClusterSnapshots",
    description: "Returns information about Elastic DocumentDB snapshots for a specified cluster.",
    method: "GET",
    path: "/cluster-snapshots",
    inputSchema: z.object({
      clusterArn: arnSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listClusterSnapshots(input),
  }),
  defineTool({
    name: "ListClusters",
    description: "Returns information about provisioned Elastic DocumentDB clusters.",
    method: "GET",
    path: "/clusters",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listClusters(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on an Elastic DocumentDB resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource whose tags are listed."),
    }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds metadata tags to an Elastic DocumentDB resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource to tag."),
      tags: tagMapSchema.describe("Tags to assign to the resource."),
    }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as TagResourceRequest),
  }),
  defineTool({
    name: "RestoreClusterFromSnapshot",
    description: "Restores an Elastic DocumentDB cluster from a snapshot.",
    method: "POST",
    path: "/cluster-snapshot/{snapshotArn}/restore",
    inputSchema: z.object({
      snapshotArn: arnSchema.describe("ARN of the snapshot to restore from."),
      clusterName: z.string().min(1).max(63).describe("Name of the restored cluster."),
      kmsKeyId: z.string().optional(),
      subnetIds: subnetIdsSchema.optional(),
      tags: tagMapSchema.optional(),
      vpcSecurityGroupIds: vpcSecurityGroupIdsSchema.optional(),
    }),
    handler: (input, client) => {
      const { snapshotArn, ...body } = input;
      return client.restoreClusterFromSnapshot(
        snapshotArn,
        body as RestoreClusterFromSnapshotRequest
      );
    },
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes metadata tags from an Elastic DocumentDB resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource whose tags are removed."),
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(50)
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DocDbElasticClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Re-exported for consumers building typed tool handlers. */
export type { Auth };
