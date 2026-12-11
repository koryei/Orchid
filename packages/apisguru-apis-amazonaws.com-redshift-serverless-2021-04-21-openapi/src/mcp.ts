/**
 * Semantic MCP server for Amazon Redshift Serverless (2021-04-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are generated from the field table below, so the whole tool surface
 * stays in sync with the operation registry in `./client`.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  RedshiftServerlessClient,
  endpointPath,
  type ApiResult,
  type JsonObject,
  type OperationId,
  type Operations,
} from "./client";
import { InvalidInputError, sanitizeObject } from "./sanitize";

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

/** Longest accepted free-form string field value. */
const MAX_FIELD_LENGTH = 4096;

const tagSchema = z
  .object({ key: z.string().min(1).max(128), value: z.string().max(256) })
  .describe("A key/value tag pair.");

const FIELDS: Record<string, z.ZodTypeAny> = {
  activateCaseSensitiveIdentifier: z.boolean(),
  adminUserPassword: z.string().min(8).max(MAX_FIELD_LENGTH),
  adminUsername: z.string().min(1).max(MAX_FIELD_LENGTH),
  amount: z.number().positive(),
  baseCapacity: z.number().int().min(8),
  breachAction: z.enum(["log", "emit-metric", "deactivate"]),
  configParameters: z
    .array(
      z.object({ parameterKey: z.string().max(256).optional(), parameterValue: z.string().max(256).optional() })
    )
    .max(64),
  dbName: z.string().max(MAX_FIELD_LENGTH),
  defaultIamRoleArn: z.string().max(MAX_FIELD_LENGTH),
  durationSeconds: z.number().int().min(900).max(3600),
  endTime: z.string().max(MAX_FIELD_LENGTH),
  enhancedVpcRouting: z.boolean(),
  finalSnapshotName: z.string().max(MAX_FIELD_LENGTH),
  finalSnapshotRetentionPeriod: z.number().int().min(-1),
  iamRoles: z.array(z.string().max(MAX_FIELD_LENGTH)).max(64),
  kmsKeyId: z.string().max(MAX_FIELD_LENGTH),
  logExports: z.array(z.enum(["useractivitylog", "userlog", "connectionlog"])).max(16),
  maxResults: z.number().int().min(1).max(100),
  namespaceArn: z.string().max(MAX_FIELD_LENGTH),
  namespaceName: z.string().min(3).max(64),
  newTableName: z.string().max(MAX_FIELD_LENGTH),
  nextToken: z.string().min(1).max(1024),
  ownerAccount: z.string().max(MAX_FIELD_LENGTH),
  period: z.enum(["daily", "weekly", "monthly"]),
  policy: z.string().min(1).max(MAX_FIELD_LENGTH),
  port: z.number().int().min(1).max(65535),
  publiclyAccessible: z.boolean(),
  recoveryPointId: z.string().max(MAX_FIELD_LENGTH),
  resourceArn: z.string().min(1).max(1011),
  retentionPeriod: z.number().int().min(-1).max(3653),
  securityGroupIds: z.array(z.string().max(MAX_FIELD_LENGTH)).max(64),
  snapshotArn: z.string().max(MAX_FIELD_LENGTH),
  snapshotName: z.string().min(1).max(255),
  sourceDatabaseName: z.string().max(MAX_FIELD_LENGTH),
  sourceSchemaName: z.string().max(MAX_FIELD_LENGTH),
  sourceTableName: z.string().max(MAX_FIELD_LENGTH),
  startTime: z.string().max(MAX_FIELD_LENGTH),
  subnetIds: z.array(z.string().max(MAX_FIELD_LENGTH)).min(1).max(64),
  tableRestoreRequestId: z.string().max(MAX_FIELD_LENGTH),
  tagKeys: z.array(z.string().max(256)).max(200),
  tags: z.array(tagSchema).max(200),
  targetDatabaseName: z.string().max(MAX_FIELD_LENGTH),
  targetSchemaName: z.string().max(MAX_FIELD_LENGTH),
  usageLimitId: z.string().max(MAX_FIELD_LENGTH),
  usageType: z.enum(["serverless-compute", "cross-region-datasharing"]),
  vpcId: z.string().max(MAX_FIELD_LENGTH),
  vpcSecurityGroupIds: z.array(z.string().max(MAX_FIELD_LENGTH)).max(64),
  workgroupName: z.string().min(3).max(64),
};

const DESCRIPTIONS: Record<string, string> = {
  amount: "Limit amount; must be positive.",
  maxResults: "Maximum number of results to return (1-100).",
  nextToken: "Opaque pagination token returned by a previous call.",
  resourceArn: "Amazon Resource Name (ARN) of the target resource.",
  tags: "Tags to attach to or remove from the resource.",
  workgroupName: "Workgroup name (3-64 lowercase alphanumeric characters or hyphens).",
  namespaceName: "Namespace name (3-64 lowercase alphanumeric characters or hyphens).",
};

/**
 * Per-operation field lists: `OperationId:required,fields|optional,fields`.
 * Required fields become mandatory schema keys, optional ones are `.optional()`.
 */
const SCHEMA_TABLE: string[] = [
  "ConvertRecoveryPointToSnapshot:recoveryPointId,snapshotName|retentionPeriod,tags",
  "CreateEndpointAccess:endpointName,subnetIds,workgroupName|vpcSecurityGroupIds",
  "CreateNamespace:namespaceName|adminUserPassword,adminUsername,dbName,defaultIamRoleArn,iamRoles,kmsKeyId,logExports,tags",
  "CreateSnapshot:namespaceName,snapshotName|retentionPeriod,tags",
  "CreateUsageLimit:amount,resourceArn,usageType|breachAction,period",
  "CreateWorkgroup:namespaceName,workgroupName|baseCapacity,configParameters,enhancedVpcRouting,port,publiclyAccessible,securityGroupIds,subnetIds,tags",
  "DeleteEndpointAccess:endpointName|",
  "DeleteNamespace:namespaceName|finalSnapshotName,finalSnapshotRetentionPeriod",
  "DeleteResourcePolicy:resourceArn|",
  "DeleteSnapshot:snapshotName|",
  "DeleteUsageLimit:usageLimitId|",
  "DeleteWorkgroup:workgroupName|",
  "GetCredentials:workgroupName|dbName,durationSeconds",
  "GetEndpointAccess:endpointName|",
  "GetNamespace:namespaceName|",
  "GetRecoveryPoint:recoveryPointId|",
  "GetResourcePolicy:resourceArn|",
  "GetSnapshot:|ownerAccount,snapshotArn,snapshotName",
  "GetTableRestoreStatus:tableRestoreRequestId|",
  "GetUsageLimit:usageLimitId|",
  "GetWorkgroup:workgroupName|",
  "ListEndpointAccess:|maxResults,nextToken,vpcId,workgroupName",
  "ListNamespaces:|maxResults,nextToken",
  "ListRecoveryPoints:|endTime,maxResults,namespaceArn,namespaceName,nextToken,startTime",
  "ListSnapshots:|endTime,maxResults,namespaceArn,namespaceName,nextToken,ownerAccount,startTime",
  "ListTableRestoreStatus:|maxResults,namespaceName,nextToken,workgroupName",
  "ListTagsForResource:resourceArn|",
  "ListUsageLimits:|maxResults,nextToken,resourceArn,usageType",
  "ListWorkgroups:|maxResults,nextToken",
  "PutResourcePolicy:policy,resourceArn|",
  "RestoreFromRecoveryPoint:namespaceName,recoveryPointId,workgroupName|",
  "RestoreFromSnapshot:namespaceName,workgroupName|ownerAccount,snapshotArn,snapshotName",
  "RestoreTableFromSnapshot:namespaceName,newTableName,snapshotName,sourceDatabaseName,sourceTableName,workgroupName|activateCaseSensitiveIdentifier,sourceSchemaName,targetDatabaseName,targetSchemaName",
  "TagResource:resourceArn,tags|",
  "UntagResource:resourceArn,tagKeys|",
  "UpdateEndpointAccess:endpointName|vpcSecurityGroupIds",
  "UpdateNamespace:namespaceName|adminUserPassword,adminUsername,defaultIamRoleArn,iamRoles,kmsKeyId,logExports",
  "UpdateSnapshot:snapshotName|retentionPeriod",
  "UpdateUsageLimit:usageLimitId|amount,breachAction",
  "UpdateWorkgroup:workgroupName|baseCapacity,configParameters,enhancedVpcRouting,port,publiclyAccessible,securityGroupIds,subnetIds",
];

/** Turns `CreateNamespace` into `create namespace`. */
function humanize(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

function fieldSchema(name: string): z.ZodTypeAny {
  const base = FIELDS[name] ?? z.string().max(MAX_FIELD_LENGTH);
  return base.describe(DESCRIPTIONS[name] ?? humanize(name));
}

function toList(raw: string): string[] {
  return raw.length === 0 ? [] : raw.split(",");
}

function inputSchemaFor(required: string[], optional: string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of required) {
    shape[name] = fieldSchema(name);
  }
  for (const name of optional) {
    shape[name] = fieldSchema(name).optional();
  }
  return z.object(shape).strict();
}

let sharedClient: RedshiftServerlessClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RedshiftServerlessClient {
  if (sharedClient === null) {
    sharedClient = new RedshiftServerlessClient();
  }
  return sharedClient;
}

async function invoke(
  schema: z.ZodTypeAny,
  operationId: OperationId,
  input: unknown,
  client?: RedshiftServerlessClient
): Promise<ApiResult> {
  const parsed = schema.parse(input);
  const sanitized = sanitizeObject(parsed);
  const method = (operationId.charAt(0).toLowerCase() + operationId.slice(1)) as keyof Operations;
  return (client ?? getSharedClient())[method](sanitized);
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SCHEMA_TABLE.map((line): McpTool => {
  const at = line.indexOf(":");
  const operationId = line.slice(0, at) as OperationId;
  const [required = "", optional = ""] = line.slice(at + 1).split("|");
  const inputSchema = inputSchemaFor(toList(required), toList(optional));
  return {
    name: operationId,
    description: `Amazon Redshift Serverless: ${humanize(operationId)}.`,
    method: "POST",
    path: endpointPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: RedshiftServerlessClient) =>
      invoke(inputSchema, operationId, input, client),
  };
});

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
    throw new InvalidInputError(`Unknown MCP tool: ${name.slice(0, 80)}`);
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

/** The operation registry this server was generated from. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;
