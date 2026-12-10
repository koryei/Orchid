/**
 * Semantic MCP server for Amazon Redshift Serverless (2021-04-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RedshiftServerlessClient,
  endpointPath,
  type ConvertRecoveryPointToSnapshotRequest,
  type CreateEndpointAccessRequest,
  type CreateNamespaceRequest,
  type CreateSnapshotRequest,
  type CreateUsageLimitRequest,
  type CreateWorkgroupRequest,
  type DeleteEndpointAccessRequest,
  type DeleteNamespaceRequest,
  type DeleteResourcePolicyRequest,
  type DeleteSnapshotRequest,
  type DeleteUsageLimitRequest,
  type DeleteWorkgroupRequest,
  type GetCredentialsRequest,
  type GetEndpointAccessRequest,
  type GetNamespaceRequest,
  type GetRecoveryPointRequest,
  type GetResourcePolicyRequest,
  type GetSnapshotRequest,
  type GetTableRestoreStatusRequest,
  type GetUsageLimitRequest,
  type GetWorkgroupRequest,
  type JsonObject,
  type ListEndpointAccessRequest,
  type ListNamespacesRequest,
  type ListRecoveryPointsRequest,
  type ListSnapshotsRequest,
  type ListTableRestoreStatusRequest,
  type ListTagsForResourceRequest,
  type ListUsageLimitsRequest,
  type ListWorkgroupsRequest,
  type PutResourcePolicyRequest,
  type RestoreFromRecoveryPointRequest,
  type RestoreFromSnapshotRequest,
  type RestoreTableFromSnapshotRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateEndpointAccessRequest,
  type UpdateNamespaceRequest,
  type UpdateSnapshotRequest,
  type UpdateUsageLimitRequest,
  type UpdateWorkgroupRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name (ARN) of the target resource.");

const nameSchema = (label: string, min = 3) =>
  z
    .string()
    .min(min)
    .max(64)
    .describe(`${label} (3-64 lowercase alphanumeric characters or hyphens).`);

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results to return (1-100).");

const nextTokenSchema = z
  .string()
  .min(8)
  .max(1024)
  .optional()
  .describe("Opaque pagination token returned by a previous call.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("Tag key."),
    value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key/value tag pair.");

const tagsSchema = z.array(tagSchema).max(200).optional().describe("Tags to attach to the resource.");

const configParameterSchema = z
  .object({
    parameterKey: z.string().optional().describe("Parameter name, e.g. search_path."),
    parameterValue: z.string().optional().describe("Value assigned to the parameter."),
  })
  .describe("Advanced database configuration parameter.");

const logExportSchema = z
  .enum(["useractivitylog", "userlog", "connectionlog"])
  .describe("Log type exported by the namespace.");

const usageTypeSchema = z
  .enum(["serverless-compute", "cross-region-datasharing"])
  .describe("Amazon Redshift Serverless feature to limit.");

const breachActionSchema = z
  .enum(["log", "emit-metric", "deactivate"])
  .describe("Action taken when the usage limit is reached.");

const periodSchema = z.enum(["daily", "weekly", "monthly"]).describe("Time period of the limit.");

const timestampSchema = z.string().describe("ISO-8601 timestamp.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RedshiftServerlessClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RedshiftServerlessClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly invoke: (input: z.infer<S>, client: RedshiftServerlessClient) => Promise<unknown>;
}

let sharedClient: RedshiftServerlessClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RedshiftServerlessClient {
  if (sharedClient === null) {
    sharedClient = new RedshiftServerlessClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: endpointPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: RedshiftServerlessClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.invoke(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ConvertRecoveryPointToSnapshot",
    description: "Converts a recovery point into a snapshot.",
    inputSchema: z.object({
      recoveryPointId: z.string().describe("Unique identifier of the recovery point."),
      snapshotName: z.string().describe("Name of the new snapshot."),
      retentionPeriod: z.number().int().optional().describe("Days to retain the snapshot."),
      tags: tagsSchema,
    }),
    invoke: (input, client) =>
      client.convertRecoveryPointToSnapshot(input as ConvertRecoveryPointToSnapshotRequest),
  }),
  defineTool({
    name: "CreateEndpointAccess",
    description: "Creates an Amazon Redshift Serverless managed VPC endpoint.",
    inputSchema: z.object({
      endpointName: nameSchema("Endpoint name", 1),
      subnetIds: z.array(z.string()).min(1).describe("Subnet identifiers for the endpoint."),
      workgroupName: nameSchema("Workgroup name"),
      vpcSecurityGroupIds: z.array(z.string()).optional().describe("Security group identifiers."),
    }),
    invoke: (input, client) => client.createEndpointAccess(input as CreateEndpointAccessRequest),
  }),
  defineTool({
    name: "CreateNamespace",
    description: "Creates a namespace in Amazon Redshift Serverless.",
    inputSchema: z.object({
      namespaceName: nameSchema("Namespace name"),
      adminUserPassword: z.string().optional().describe("Administrator password."),
      adminUsername: z.string().optional().describe("Administrator user name."),
      dbName: z.string().optional().describe("Name of the first database."),
      defaultIamRoleArn: z.string().optional().describe("Default IAM role ARN."),
      iamRoles: z.array(z.string()).optional().describe("IAM roles to associate."),
      kmsKeyId: z.string().optional().describe("KMS key used to encrypt data."),
      logExports: z.array(logExportSchema).optional().describe("Log types to export."),
      tags: tagsSchema,
    }),
    invoke: (input, client) => client.createNamespace(input as CreateNamespaceRequest),
  }),
  defineTool({
    name: "CreateSnapshot",
    description: "Creates a snapshot of all databases in a namespace.",
    inputSchema: z.object({
      namespaceName: z.string().describe("Namespace to snapshot."),
      snapshotName: z.string().describe("Name of the snapshot."),
      retentionPeriod: z.number().int().optional().describe("Days to retain the snapshot."),
      tags: tagsSchema,
    }),
    invoke: (input, client) => client.createSnapshot(input as CreateSnapshotRequest),
  }),
  defineTool({
    name: "CreateUsageLimit",
    description: "Creates a usage limit for a specified usage type.",
    inputSchema: z.object({
      amount: z.number().describe("Limit amount; must be positive."),
      resourceArn: arnSchema,
      usageType: usageTypeSchema,
      breachAction: breachActionSchema.optional(),
      period: periodSchema.optional(),
    }),
    invoke: (input, client) => client.createUsageLimit(input as CreateUsageLimitRequest),
  }),
  defineTool({
    name: "CreateWorkgroup",
    description: "Creates a workgroup in Amazon Redshift Serverless.",
    inputSchema: z.object({
      namespaceName: nameSchema("Namespace name"),
      workgroupName: nameSchema("Workgroup name"),
      baseCapacity: z.number().int().optional().describe("Base capacity in RPUs."),
      configParameters: z.array(configParameterSchema).optional(),
      enhancedVpcRouting: z.boolean().optional(),
      port: z.number().int().optional(),
      publiclyAccessible: z.boolean().optional(),
      securityGroupIds: z.array(z.string()).optional(),
      subnetIds: z.array(z.string()).optional(),
      tags: tagsSchema,
    }),
    invoke: (input, client) => client.createWorkgroup(input as CreateWorkgroupRequest),
  }),
  defineTool({
    name: "DeleteEndpointAccess",
    description: "Deletes an Amazon Redshift Serverless managed VPC endpoint.",
    inputSchema: z.object({ endpointName: nameSchema("Endpoint name", 1) }),
    invoke: (input, client) => client.deleteEndpointAccess(input as DeleteEndpointAccessRequest),
  }),
  defineTool({
    name: "DeleteNamespace",
    description: "Deletes a namespace, optionally taking a final snapshot first.",
    inputSchema: z.object({
      namespaceName: nameSchema("Namespace name"),
      finalSnapshotName: z.string().optional(),
      finalSnapshotRetentionPeriod: z.number().int().optional(),
    }),
    invoke: (input, client) => client.deleteNamespace(input as DeleteNamespaceRequest),
  }),
  defineTool({
    name: "DeleteResourcePolicy",
    description: "Deletes the specified resource policy.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    invoke: (input, client) => client.deleteResourcePolicy(input as DeleteResourcePolicyRequest),
  }),
  defineTool({
    name: "DeleteSnapshot",
    description: "Deletes a snapshot from Amazon Redshift Serverless.",
    inputSchema: z.object({ snapshotName: z.string().describe("Snapshot to delete.") }),
    invoke: (input, client) => client.deleteSnapshot(input as DeleteSnapshotRequest),
  }),
  defineTool({
    name: "DeleteUsageLimit",
    description: "Deletes a usage limit.",
    inputSchema: z.object({ usageLimitId: z.string().describe("Usage limit identifier.") }),
    invoke: (input, client) => client.deleteUsageLimit(input as DeleteUsageLimitRequest),
  }),
  defineTool({
    name: "DeleteWorkgroup",
    description: "Deletes a workgroup.",
    inputSchema: z.object({ workgroupName: nameSchema("Workgroup name") }),
    invoke: (input, client) => client.deleteWorkgroup(input as DeleteWorkgroupRequest),
  }),
  defineTool({
    name: "GetCredentials",
    description: "Returns a database user name and temporary password.",
    inputSchema: z.object({
      workgroupName: nameSchema("Workgroup name"),
      dbName: z.string().optional().describe("Database to authorize against."),
      durationSeconds: z
        .number()
        .int()
        .min(900)
        .max(3600)
        .optional()
        .describe("Credential lifetime in seconds (900-3600)."),
    }),
    invoke: (input, client) => client.getCredentials(input as GetCredentialsRequest),
  }),
  defineTool({
    name: "GetEndpointAccess",
    description: "Returns information about a VPC endpoint.",
    inputSchema: z.object({ endpointName: nameSchema("Endpoint name", 1) }),
    invoke: (input, client) => client.getEndpointAccess(input as GetEndpointAccessRequest),
  }),
  defineTool({
    name: "GetNamespace",
    description: "Returns information about a namespace.",
    inputSchema: z.object({ namespaceName: nameSchema("Namespace name") }),
    invoke: (input, client) => client.getNamespace(input as GetNamespaceRequest),
  }),
  defineTool({
    name: "GetRecoveryPoint",
    description: "Returns information about a recovery point.",
    inputSchema: z.object({ recoveryPointId: z.string().describe("Recovery point identifier.") }),
    invoke: (input, client) => client.getRecoveryPoint(input as GetRecoveryPointRequest),
  }),
  defineTool({
    name: "GetResourcePolicy",
    description: "Returns a resource policy.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    invoke: (input, client) => client.getResourcePolicy(input as GetResourcePolicyRequest),
  }),
  defineTool({
    name: "GetSnapshot",
    description: "Returns information about a specific snapshot.",
    inputSchema: z.object({
      ownerAccount: z.string().optional().describe("Owner account of a shared snapshot."),
      snapshotArn: z.string().optional().describe("ARN of the snapshot."),
      snapshotName: z.string().optional().describe("Name of the snapshot."),
    }),
    invoke: (input, client) => client.getSnapshot(input as GetSnapshotRequest),
  }),
  defineTool({
    name: "GetTableRestoreStatus",
    description: "Returns information about a table restore request.",
    inputSchema: z.object({
      tableRestoreRequestId: z.string().describe("Identifier of the restore request."),
    }),
    invoke: (input, client) => client.getTableRestoreStatus(input as GetTableRestoreStatusRequest),
  }),
  defineTool({
    name: "GetUsageLimit",
    description: "Returns information about a usage limit.",
    inputSchema: z.object({ usageLimitId: z.string().describe("Usage limit identifier.") }),
    invoke: (input, client) => client.getUsageLimit(input as GetUsageLimitRequest),
  }),
  defineTool({
    name: "GetWorkgroup",
    description: "Returns information about a specific workgroup.",
    inputSchema: z.object({ workgroupName: nameSchema("Workgroup name") }),
    invoke: (input, client) => client.getWorkgroup(input as GetWorkgroupRequest),
  }),
  defineTool({
    name: "ListEndpointAccess",
    description: "Returns an array of endpoint access objects.",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      vpcId: z.string().optional().describe("VPC identifier to filter by."),
      workgroupName: z.string().optional().describe("Workgroup name to filter by."),
    }),
    invoke: (input, client) => client.listEndpointAccess(input as ListEndpointAccessRequest),
  }),
  defineTool({
    name: "ListNamespaces",
    description: "Returns information about a list of namespaces.",
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    invoke: (input, client) => client.listNamespaces(input as ListNamespacesRequest),
  }),
  defineTool({
    name: "ListRecoveryPoints",
    description: "Returns an array of recovery points.",
    inputSchema: z.object({
      endTime: timestampSchema.optional().describe("Creation end time filter."),
      maxResults: maxResultsSchema,
      namespaceArn: z.string().optional().describe("Namespace ARN filter."),
      namespaceName: z.string().optional().describe("Namespace name filter."),
      nextToken: nextTokenSchema,
      startTime: timestampSchema.optional().describe("Creation start time filter."),
    }),
    invoke: (input, client) => client.listRecoveryPoints(input as ListRecoveryPointsRequest),
  }),
  defineTool({
    name: "ListSnapshots",
    description: "Returns a list of snapshots.",
    inputSchema: z.object({
      endTime: timestampSchema.optional().describe("Creation end time filter."),
      maxResults: maxResultsSchema,
      namespaceArn: z.string().optional().describe("Namespace ARN filter."),
      namespaceName: z.string().optional().describe("Namespace name filter."),
      nextToken: nextTokenSchema,
      ownerAccount: z.string().optional().describe("Owner account filter."),
      startTime: timestampSchema.optional().describe("Creation start time filter."),
    }),
    invoke: (input, client) => client.listSnapshots(input as ListSnapshotsRequest),
  }),
  defineTool({
    name: "ListTableRestoreStatus",
    description: "Returns information about table restore requests.",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      namespaceName: z.string().optional().describe("Namespace filter."),
      nextToken: nextTokenSchema,
      workgroupName: z.string().optional().describe("Workgroup filter."),
    }),
    invoke: (input, client) => client.listTableRestoreStatus(input as ListTableRestoreStatusRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a resource.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    invoke: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListUsageLimits",
    description: "Lists all usage limits.",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      resourceArn: z.string().optional().describe("Resource ARN filter."),
      usageType: usageTypeSchema.optional(),
    }),
    invoke: (input, client) => client.listUsageLimits(input as ListUsageLimitsRequest),
  }),
  defineTool({
    name: "ListWorkgroups",
    description: "Returns information about a list of workgroups.",
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    invoke: (input, client) => client.listWorkgroups(input as ListWorkgroupsRequest),
  }),
  defineTool({
    name: "PutResourcePolicy",
    description: "Creates or updates a resource policy.",
    inputSchema: z.object({
      policy: z.string().min(1).describe("JSON policy document."),
      resourceArn: arnSchema,
    }),
    invoke: (input, client) => client.putResourcePolicy(input as PutResourcePolicyRequest),
  }),
  defineTool({
    name: "RestoreFromRecoveryPoint",
    description: "Restores data from a recovery point.",
    inputSchema: z.object({
      namespaceName: nameSchema("Namespace name"),
      recoveryPointId: z.string().describe("Recovery point identifier."),
      workgroupName: nameSchema("Workgroup name"),
    }),
    invoke: (input, client) => client.restoreFromRecoveryPoint(input as RestoreFromRecoveryPointRequest),
  }),
  defineTool({
    name: "RestoreFromSnapshot",
    description: "Restores a namespace from a snapshot.",
    inputSchema: z.object({
      namespaceName: nameSchema("Namespace name"),
      workgroupName: nameSchema("Workgroup name"),
      ownerAccount: z.string().optional().describe("Account that owns the snapshot."),
      snapshotArn: z.string().optional().describe("ARN of the snapshot to restore."),
      snapshotName: z.string().optional().describe("Name of the snapshot to restore."),
    }),
    invoke: (input, client) => client.restoreFromSnapshot(input as RestoreFromSnapshotRequest),
  }),
  defineTool({
    name: "RestoreTableFromSnapshot",
    description: "Restores a table from a snapshot.",
    inputSchema: z.object({
      namespaceName: z.string().describe("Namespace of the snapshot."),
      newTableName: z.string().describe("Name of the restored table."),
      snapshotName: z.string().describe("Snapshot to restore from."),
      sourceDatabaseName: z.string().describe("Source database name."),
      sourceTableName: z.string().describe("Source table name."),
      workgroupName: z.string().describe("Workgroup to restore into."),
      activateCaseSensitiveIdentifier: z.boolean().optional(),
      sourceSchemaName: z.string().optional(),
      targetDatabaseName: z.string().optional(),
      targetSchemaName: z.string().optional(),
    }),
    invoke: (input, client) => client.restoreTableFromSnapshot(input as RestoreTableFromSnapshotRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to a resource.",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tags: z.array(tagSchema).describe("Tags to assign."),
    }),
    invoke: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag or set of tags from a resource.",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string()).describe("Tag keys to remove."),
    }),
    invoke: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateEndpointAccess",
    description: "Updates an Amazon Redshift Serverless managed endpoint.",
    inputSchema: z.object({
      endpointName: nameSchema("Endpoint name", 1),
      vpcSecurityGroupIds: z.array(z.string()).optional(),
    }),
    invoke: (input, client) => client.updateEndpointAccess(input as UpdateEndpointAccessRequest),
  }),
  defineTool({
    name: "UpdateNamespace",
    description: "Updates a namespace with the specified settings.",
    inputSchema: z.object({
      namespaceName: nameSchema("Namespace name"),
      adminUserPassword: z.string().optional(),
      adminUsername: z.string().optional(),
      defaultIamRoleArn: z.string().optional(),
      iamRoles: z.array(z.string()).optional(),
      kmsKeyId: z.string().optional(),
      logExports: z.array(logExportSchema).optional(),
    }),
    invoke: (input, client) => client.updateNamespace(input as UpdateNamespaceRequest),
  }),
  defineTool({
    name: "UpdateSnapshot",
    description: "Updates a snapshot's retention period.",
    inputSchema: z.object({
      snapshotName: z.string().describe("Snapshot to update."),
      retentionPeriod: z.number().int().optional().describe("New retention period in days."),
    }),
    invoke: (input, client) => client.updateSnapshot(input as UpdateSnapshotRequest),
  }),
  defineTool({
    name: "UpdateUsageLimit",
    description: "Updates a usage limit.",
    inputSchema: z.object({
      usageLimitId: z.string().describe("Usage limit identifier."),
      amount: z.number().optional().describe("New limit amount."),
      breachAction: breachActionSchema.optional(),
    }),
    invoke: (input, client) => client.updateUsageLimit(input as UpdateUsageLimitRequest),
  }),
  defineTool({
    name: "UpdateWorkgroup",
    description: "Updates a workgroup with the specified configuration.",
    inputSchema: z.object({
      workgroupName: nameSchema("Workgroup name"),
      baseCapacity: z.number().int().optional(),
      configParameters: z.array(configParameterSchema).optional(),
      enhancedVpcRouting: z.boolean().optional(),
      port: z.number().int().optional(),
      publiclyAccessible: z.boolean().optional(),
      securityGroupIds: z.array(z.string()).optional(),
      subnetIds: z.array(z.string()).optional(),
    }),
    invoke: (input, client) => client.updateWorkgroup(input as UpdateWorkgroupRequest),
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
  client?: RedshiftServerlessClient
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
