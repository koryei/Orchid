/**
 * Semantic MCP server for the AWS CloudHSM V2 API (2017-04-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CloudHsmClient,
  type CopyBackupToRegionRequest,
  type CreateClusterRequest,
  type CreateHsmRequest,
  type DeleteHsmRequest,
  type DescribeBackupsRequest,
  type DescribeClustersRequest,
  type InitializeClusterRequest,
  type JsonObject,
  type ListTagsRequest,
  type ModifyBackupAttributesRequest,
  type ModifyClusterRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
} from "./client";

const backupIdSchema = z
  .string()
  .regex(/^backup-[2-7a-zA-Z]{11,16}$/)
  .describe("Backup identifier, e.g. backup-abc123def45.");

const clusterIdSchema = z
  .string()
  .regex(/^cluster-[2-7a-zA-Z]{11,16}$/)
  .describe("Cluster identifier, e.g. cluster-abc123def45.");

const hsmIdSchema = z
  .string()
  .regex(/^hsm-[2-7a-zA-Z]{11,16}$/)
  .describe("HSM identifier, e.g. hsm-abc123def45.");

const eniIdSchema = z
  .string()
  .regex(/^eni-[0-9a-fA-F]{8,17}$/)
  .describe("Elastic network interface identifier, e.g. eni-0a1b2c3d4e.");

const ipAddressSchema = z
  .string()
  .regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/)
  .describe("IPv4 address of an HSM elastic network interface.");

const subnetIdSchema = z
  .string()
  .regex(/^subnet-[0-9a-fA-F]{8,17}$/)
  .describe("Subnet identifier, e.g. subnet-0a1b2c3d.");

const regionSchema = z
  .string()
  .regex(/^[a-z]{2}(-(gov))?-(east|west|north|south|central){1,2}-\d$/)
  .describe("AWS region name, e.g. us-east-1.");

const availabilityZoneSchema = z
  .string()
  .regex(/^[a-z]{2}(-(gov))?-(east|west|north|south|central){1,2}-\d[a-z]$/)
  .describe("Availability Zone, e.g. us-east-1a.");

const nextTokenSchema = z
  .string()
  .max(256)
  .describe("Opaque pagination token returned by a previous call.");

const resourceIdSchema = z
  .string()
  .regex(/^(?:cluster|backup)-[2-7a-zA-Z]{11,16}$/)
  .describe("Cluster or backup identifier that owns the tags.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag key.");

const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag value.");

const tagSchema = z.object({ Key: tagKeySchema, Value: tagValueSchema }).describe("A key-value tag.");

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags applied to a resource.");

const tagKeyListSchema = z
  .array(tagKeySchema)
  .min(1)
  .max(50)
  .describe("Tag keys to remove; values are ignored.");

const filtersSchema = z
  .record(z.array(z.string()))
  .describe("Map of filter name to accepted values, e.g. { states: ['READY'] }.");

const backupRetentionPolicySchema = z
  .object({
    Type: z.enum(["DAYS"]).optional().describe("Retention unit; only DAYS is supported."),
    Value: z
      .string()
      .regex(/^[0-9]+$/)
      .min(1)
      .max(3)
      .optional()
      .describe("Number of days to retain backups, between 7 and 379."),
  })
  .describe("A policy that defines the number of days to retain backups.");

const hsmTypeSchema = z
  .string()
  .regex(/^(hsm1\.medium)$/)
  .describe("HSM type; currently only hsm1.medium is allowed.");

const certSchema = z
  .string()
  .max(5000)
  .regex(/^[a-zA-Z0-9+\-/=\s]*$/)
  .describe("PEM certificate or certificate signing request.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudHsmClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudHsmClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: CloudHsmClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: CloudHsmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudHsmClient {
  if (sharedClient === null) {
    sharedClient = new CloudHsmClient();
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
    handler: (input: unknown, client?: CloudHsmClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CopyBackupToRegion",
    description: "Copy an AWS CloudHSM cluster backup to a different region.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.CopyBackupToRegion",
    inputSchema: z.object({
      DestinationRegion: regionSchema.describe("Region that will contain the copied backup."),
      BackupId: backupIdSchema.describe("Backup to copy to the destination region."),
      TagList: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.copyBackupToRegion(input as CopyBackupToRegionRequest),
  }),
  defineTool({
    name: "CreateCluster",
    description: "Creates a new AWS CloudHSM cluster.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.CreateCluster",
    inputSchema: z.object({
      HsmType: hsmTypeSchema,
      SubnetIds: z.array(subnetIdSchema).min(1).max(10).describe("Subnets for the cluster."),
      BackupRetentionPolicy: backupRetentionPolicySchema.optional(),
      SourceBackupId: backupIdSchema.optional(),
      TagList: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createCluster(input as CreateClusterRequest),
  }),
  defineTool({
    name: "CreateHsm",
    description: "Creates a new hardware security module in the specified AWS CloudHSM cluster.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.CreateHsm",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      AvailabilityZone: availabilityZoneSchema,
      IpAddress: ipAddressSchema.optional(),
    }),
    handler: (input, client) => client.createHsm(input as CreateHsmRequest),
  }),
  defineTool({
    name: "DeleteBackup",
    description:
      "Deletes a specified AWS CloudHSM backup. A backup can be restored up to 7 days after deletion.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DeleteBackup",
    inputSchema: z.object({ BackupId: backupIdSchema }),
    handler: (input, client) => client.deleteBackup(input),
  }),
  defineTool({
    name: "DeleteCluster",
    description:
      "Deletes the specified AWS CloudHSM cluster. All HSMs in the cluster must be deleted first.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DeleteCluster",
    inputSchema: z.object({ ClusterId: clusterIdSchema }),
    handler: (input, client) => client.deleteCluster(input),
  }),
  defineTool({
    name: "DeleteHsm",
    description:
      "Deletes the specified HSM, identified by HSM ID, ENI ID or ENI IP address.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DeleteHsm",
    inputSchema: z
      .object({
        ClusterId: clusterIdSchema,
        HsmId: hsmIdSchema.optional(),
        EniId: eniIdSchema.optional(),
        EniIp: ipAddressSchema.optional(),
      })
      .refine(
        (value) =>
          value.HsmId !== undefined || value.EniId !== undefined || value.EniIp !== undefined,
        { message: "One of HsmId, EniId or EniIp is required" }
      ),
    handler: (input, client) => client.deleteHsm(input as DeleteHsmRequest),
  }),
  defineTool({
    name: "DescribeBackups",
    description: "Gets information about backups of AWS CloudHSM clusters.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DescribeBackups",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
      Filters: filtersSchema.optional(),
      SortAscending: z.boolean().optional(),
    }),
    handler: (input, client) => client.describeBackups(input as DescribeBackupsRequest),
  }),
  defineTool({
    name: "DescribeClusters",
    description: "Gets information about AWS CloudHSM clusters.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DescribeClusters",
    inputSchema: z.object({
      Filters: filtersSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(25).optional(),
    }),
    handler: (input, client) => client.describeClusters(input as DescribeClustersRequest),
  }),
  defineTool({
    name: "InitializeCluster",
    description:
      "Claims an AWS CloudHSM cluster by submitting the cluster certificate and the CA root certificate.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.InitializeCluster",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      SignedCert: certSchema.describe("Cluster certificate signed by your issuing CA."),
      TrustAnchor: certSchema.describe("Self-signed issuing CA certificate."),
    }),
    handler: (input, client) => client.initializeCluster(input as InitializeClusterRequest),
  }),
  defineTool({
    name: "ListTags",
    description: "Gets a list of tags for the specified AWS CloudHSM cluster or backup.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.ListTags",
    inputSchema: z.object({
      ResourceId: resourceIdSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
    }),
    handler: (input, client) => client.listTags(input as ListTagsRequest),
  }),
  defineTool({
    name: "ModifyBackupAttributes",
    description: "Modifies attributes for an AWS CloudHSM backup.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.ModifyBackupAttributes",
    inputSchema: z.object({
      BackupId: backupIdSchema,
      NeverExpires: z
        .boolean()
        .describe("True exempts the backup from the cluster retention policy."),
    }),
    handler: (input, client) =>
      client.modifyBackupAttributes(input as ModifyBackupAttributesRequest),
  }),
  defineTool({
    name: "ModifyCluster",
    description: "Modifies an AWS CloudHSM cluster.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.ModifyCluster",
    inputSchema: z.object({
      BackupRetentionPolicy: backupRetentionPolicySchema,
      ClusterId: clusterIdSchema,
    }),
    handler: (input, client) => client.modifyCluster(input as ModifyClusterRequest),
  }),
  defineTool({
    name: "RestoreBackup",
    description: "Restores a specified AWS CloudHSM backup that is in the PENDING_DELETION state.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.RestoreBackup",
    inputSchema: z.object({ BackupId: backupIdSchema }),
    handler: (input, client) => client.restoreBackup(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or overwrites one or more tags for the specified AWS CloudHSM cluster or backup.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.TagResource",
    inputSchema: z.object({ ResourceId: resourceIdSchema, TagList: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tag keys from the specified AWS CloudHSM cluster or backup.",
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.UntagResource",
    inputSchema: z.object({ ResourceId: resourceIdSchema, TagKeyList: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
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
  client?: CloudHsmClient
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
