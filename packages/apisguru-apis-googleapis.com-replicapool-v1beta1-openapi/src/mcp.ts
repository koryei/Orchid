/**
 * Semantic MCP server for the Google Replica Pool API (v1beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ReplicaPoolClient,
  type DeletePoolParams,
  type DeleteReplicaParams,
  type GetPoolParams,
  type GetReplicaParams,
  type InsertPoolParams,
  type JsonObject,
  type ListPoolsParams,
  type ListReplicasParams,
  type Pool,
  type PoolPathParams,
  type ReplicaPathParams,
  type ResizePoolParams,
  type RestartReplicaParams,
  type Template,
  type UpdateTemplateParams,
} from "./client";

const projectNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9-]*[a-z0-9]$/)
  .describe("The project ID for this request.");

const zoneSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The zone for this replica pool, e.g. us-central1-a.");

const poolNameSchema = z
  .string()
  .min(1)
  .max(28)
  .regex(/^[a-z]([-a-z0-9]*[a-z0-9])?$/)
  .describe("The name of the replica pool for this request.");

const replicaNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The name of the replica for this request.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .describe("Maximum count of results to be returned. Acceptable values are 0 to 1000.");

const pageTokenSchema = z
  .string()
  .min(1)
  .describe("The nextPageToken value returned by a previous list request.");

const numReplicasSchema = z
  .number()
  .int()
  .min(0)
  .describe(
    "The desired number of replicas to resize to. Larger values add replicas, smaller values delete existing replicas."
  );

/** Query parameters shared by every Google API operation. */
const googleQueryShape = {
  alt: z.literal("json").optional().describe("Data format for the response."),
  fields: z
    .string()
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z
    .string()
    .optional()
    .describe("API key. Identifies your project and provides API access, quota and reports."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z
    .boolean()
    .optional()
    .describe("Returns response with indentations and line breaks."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string representing a user for quota purposes (max 40 characters)."),
  userIp: z.string().optional().describe("Deprecated. Please use quotaUser instead."),
};

const labelSchema = z
  .object({
    key: z.string().optional().describe("The key for this label."),
    value: z.string().optional().describe("The value of this label."),
  })
  .describe("A label to apply to this replica pool.");

const healthCheckSchema = z
  .object({
    checkIntervalSec: z.number().int().optional().describe("How often to run the health check."),
    description: z.string().optional().describe("The description for this health check."),
    healthyThreshold: z.number().int().optional().describe("Successes needed to be healthy."),
    host: z.string().optional().describe("Host header value sent with the health check."),
    name: z.string().optional().describe("The name of this health check."),
    path: z.string().optional().describe("The localhost request path, e.g. /healthcheck."),
    port: z.number().int().optional().describe("The TCP port for the health check requests."),
    timeoutSec: z.number().int().optional().describe("Seconds to wait before a timeout failure."),
    unhealthyThreshold: z.number().int().optional().describe("Failures needed to be unhealthy."),
  })
  .describe("An HTTP health check configured for a replica pool.");

const envVariableSchema = z
  .object({
    hidden: z.boolean().optional().describe("Deprecated, do not use."),
    name: z.string().optional().describe("The name of the environment variable."),
    value: z.string().optional().describe("The value of the variable."),
  })
  .describe("An environment variable to set for an action.");

const actionSchema = z
  .object({
    commands: z.array(z.string()).optional().describe("Commands to run, one per line."),
    envVariables: z.array(envVariableSchema).optional().describe("Environment variables to use."),
    timeoutMilliSeconds: z
      .number()
      .int()
      .optional()
      .describe("Timeout in milliseconds for the action; defaults to one hour."),
  })
  .describe("An action that gets executed during initialization of the replicas.");

const diskAttachmentSchema = z
  .object({
    deviceName: z.string().optional().describe("The device name of this disk."),
    index: z.number().int().min(0).optional().describe("Zero-based index; 0 is the boot disk."),
  })
  .describe("Specifies how to attach a disk to a Replica.");

const existingDiskSchema = z
  .object({
    attachment: diskAttachmentSchema.optional(),
    source: z.string().optional().describe("The name of the Persistent Disk resource."),
  })
  .describe("A pre-existing disk attached read-only to every replica.");

const newDiskSchema = z
  .object({
    attachment: diskAttachmentSchema.optional(),
    autoDelete: z.boolean().optional().describe("Delete this disk with the instance."),
    boot: z.boolean().optional().describe("Whether this is the root persistent disk."),
    initializeParams: z
      .object({
        diskSizeGb: z.string().optional().describe("The size of the created disk in gigabytes."),
        diskType: z.string().optional().describe("Disk type resource, e.g. pd-ssd."),
        sourceImage: z.string().optional().describe("Name or URL of a source image."),
      })
      .optional()
      .describe("Create the new disk using these parameters."),
  })
  .describe("A persistent disk created and attached read-write to each replica.");

const metadataSchema = z
  .object({
    fingerPrint: z.string().optional().describe("Fingerprint required for updating metadata."),
    items: z
      .array(
        z.object({
          key: z.string().optional().describe("A metadata key."),
          value: z.string().optional().describe("A metadata value."),
        })
      )
      .optional()
      .describe("A list of metadata items."),
  })
  .describe("A Compute Engine metadata entry.");

const networkInterfaceSchema = z
  .object({
    accessConfigs: z
      .array(
        z.object({
          name: z.string().optional().describe("Name of this access configuration."),
          natIp: z.string().optional().describe("An external IP address for this instance."),
          type: z.string().optional().describe("Type of this access configuration."),
        })
      )
      .optional()
      .describe("Configurations for this interface."),
    network: z.string().optional().describe("Name of the Network resource."),
    networkIp: z.string().optional().describe("An optional IPv4 internal network address."),
  })
  .describe("A Compute Engine NetworkInterface resource.");

const serviceAccountSchema = z
  .object({
    email: z.string().optional().describe("The service account email address."),
    scopes: z.array(z.string()).optional().describe("OAuth2 scopes to obtain."),
  })
  .describe("A Compute Engine service account.");

const tagSchema = z
  .object({
    fingerPrint: z.string().optional().describe("Fingerprint required for updating tags."),
    items: z.array(z.string()).optional().describe("Items contained in this tag."),
  })
  .describe("A Compute Engine instance tag.");

const vmParamsSchema = z
  .object({
    baseInstanceName: z.string().optional().describe("Deprecated base instance name."),
    canIpForward: z.boolean().optional().describe("Enables IP forwarding for the instance."),
    description: z.string().optional().describe("An optional textual description."),
    disksToAttach: z
      .array(existingDiskSchema)
      .optional()
      .describe("Existing disks to attach read-only to each replica."),
    disksToCreate: z
      .array(newDiskSchema)
      .optional()
      .describe("Disks to create and attach to each replica."),
    machineType: z.string().optional().describe("The machine type resource name."),
    metadata: metadataSchema.optional(),
    networkInterfaces: z
      .array(networkInterfaceSchema)
      .optional()
      .describe("Network interfaces for the instance."),
    onHostMaintenance: z.string().optional().describe("Host maintenance behaviour."),
    serviceAccounts: z.array(serviceAccountSchema).optional().describe("Service accounts."),
    tags: tagSchema.optional(),
  })
  .describe("Parameters for creating a Compute Engine instance.");

const templateSchema = z
  .object({
    action: actionSchema.optional(),
    healthChecks: z.array(healthCheckSchema).optional().describe("HTTP health checks."),
    version: z.string().optional().describe("A free-form version string of this template."),
    vmParams: vmParamsSchema.optional(),
  })
  .describe("The template used for creating replicas in the pool.");

const poolSchema = z
  .object({
    autoRestart: z.boolean().optional().describe("Restart replicas on failure; defaults to true."),
    baseInstanceName: z.string().optional().describe("Base instance name for the replicas."),
    currentNumReplicas: z.number().int().optional().describe("[Output Only] Replicas in the pool."),
    description: z.string().optional().describe("An optional description of the pool."),
    healthChecks: z.array(healthCheckSchema).optional().describe("Deprecated health checks."),
    initialNumReplicas: z.number().int().min(0).optional().describe("Initial replica count."),
    labels: z.array(labelSchema).optional().describe("Labels attached to the pool."),
    name: z.string().optional().describe("The name of the replica pool."),
    numReplicas: z.number().int().optional().describe("Deprecated; use initialNumReplicas."),
    resourceViews: z.array(z.string()).optional().describe("Resource views to update."),
    selfLink: z.string().optional().describe("[Output Only] Self-link of the pool."),
    targetPool: z.string().optional().describe("Deprecated; use targetPools."),
    targetPools: z.array(z.string()).optional().describe("Target pools to update."),
    template: templateSchema.optional(),
    type: z.string().optional().describe("Deprecated! Do not set."),
  })
  .describe("A replica pool resource.");

const poolsDeleteRequestSchema = z
  .object({
    abandonInstances: z
      .array(z.string())
      .optional()
      .describe("Instances to keep; their replica objects are removed but VMs survive."),
  })
  .describe("Body of the pool delete operation.");

const replicasDeleteRequestSchema = z
  .object({
    abandonInstance: z
      .boolean()
      .optional()
      .describe("Abandon the VM instance instead of deleting it along with the replica."),
  })
  .describe("Body of the replica delete operation.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ReplicaPoolClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ReplicaPoolClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ReplicaPoolClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: ReplicaPoolClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ReplicaPoolClient {
  if (sharedClient === null) {
    sharedClient = new ReplicaPoolClient();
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
    handler: (input: unknown, client?: ReplicaPoolClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "replicapool_pools_list",
    description: "List all replica pools in a zone of a project.",
    method: "GET",
    path: "/{projectName}/zones/{zone}/pools",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      maxResults: maxResultsSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) => client.listPools(input as ListPoolsParams),
  }),
  defineTool({
    name: "replicapool_pools_insert",
    description: "Insert a new replica pool.",
    method: "POST",
    path: "/{projectName}/zones/{zone}/pools",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      body: poolSchema,
    }),
    handler: (input, client) => client.insertPool(input as InsertPoolParams),
  }),
  defineTool({
    name: "replicapool_pools_get",
    description: "Get information about a single replica pool.",
    method: "GET",
    path: "/{projectName}/zones/{zone}/pools/{poolName}",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
    }),
    handler: (input, client) => client.getPool(input as GetPoolParams),
  }),
  defineTool({
    name: "replicapool_pools_delete",
    description: "Delete a replica pool, optionally abandoning selected instances.",
    method: "POST",
    path: "/{projectName}/zones/{zone}/pools/{poolName}",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      body: poolsDeleteRequestSchema.optional(),
    }),
    handler: (input, client) => client.deletePool(input as DeletePoolParams),
  }),
  defineTool({
    name: "replicapool_replicas_list",
    description: "List all replicas in a pool.",
    method: "GET",
    path: "/{projectName}/zones/{zone}/pools/{poolName}/replicas",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      maxResults: maxResultsSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) => client.listReplicas(input as ListReplicasParams),
  }),
  defineTool({
    name: "replicapool_replicas_get",
    description: "Get information about a specific replica.",
    method: "GET",
    path: "/{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      replicaName: replicaNameSchema,
    }),
    handler: (input, client) => client.getReplica(input as GetReplicaParams),
  }),
  defineTool({
    name: "replicapool_replicas_delete",
    description: "Delete a replica from the pool, optionally abandoning its VM instance.",
    method: "POST",
    path: "/{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      replicaName: replicaNameSchema,
      body: replicasDeleteRequestSchema.optional(),
    }),
    handler: (input, client) => client.deleteReplica(input as DeleteReplicaParams),
  }),
  defineTool({
    name: "replicapool_replicas_restart",
    description: "Restart a replica in a pool.",
    method: "POST",
    path: "/{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}/restart",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      replicaName: replicaNameSchema,
    }),
    handler: (input, client) => client.restartReplica(input as RestartReplicaParams),
  }),
  defineTool({
    name: "replicapool_pools_resize",
    description: "Resize a pool to the requested number of replicas.",
    method: "POST",
    path: "/{projectName}/zones/{zone}/pools/{poolName}/resize",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      numReplicas: numReplicasSchema.optional(),
    }),
    handler: (input, client) => client.resizePool(input as ResizePoolParams),
  }),
  defineTool({
    name: "replicapool_pools_updatetemplate",
    description: "Update the template used by the pool.",
    method: "POST",
    path: "/{projectName}/zones/{zone}/pools/{poolName}/updateTemplate",
    inputSchema: z.object({
      ...googleQueryShape,
      projectName: projectNameSchema,
      zone: zoneSchema,
      poolName: poolNameSchema,
      body: templateSchema,
    }),
    handler: (input, client) => client.updateTemplate(input as UpdateTemplateParams),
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
  client?: ReplicaPoolClient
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

export type { Pool, PoolPathParams, ReplicaPathParams, Template };
