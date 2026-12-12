/**
 * Semantic MCP server for the AWS Backup API (2018-11-15).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * (path parameters, an optional typed query map, an optional JSON body) and an
 * executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATIONS,
  createClient,
  pathParamNames,
  type BackupClient,
  type JsonObject,
  type OperationId,
  type OperationInput,
  type RequestOptions,
} from "./client";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(queryValueSchema)
  .optional()
  .describe("Query string parameters of the operation; undefined values are omitted.");

const bodySchema = z
  .record(z.unknown())
  .optional()
  .describe("JSON request document for the operation.");

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  backupVaultName: "The name of the logical container where backups are stored.",
  backupPlanId: "Uniquely identifies a backup plan.",
  selectionId: "Uniquely identifies a resource selection of a backup plan.",
  frameworkName: "The unique name of an audit framework.",
  reportPlanName: "The unique name of a report plan.",
  reportJobId: "The identifier of a report job.",
  recoveryPointArn: "The ARN that uniquely identifies a recovery point.",
  legalHoldId: "The identifier of a legal hold.",
  backupJobId: "Uniquely identifies a backup job.",
  copyJobId: "Uniquely identifies a copy job.",
  restoreJobId: "Uniquely identifies a restore job.",
  resourceArn: "The ARN that uniquely identifies a resource.",
  templateId: "Uniquely identifies a stored backup plan template.",
};

const DESCRIPTIONS: Record<string, string> = {
  CancelLegalHold: "Removes the specified legal hold from a recovery point.",
  CreateBackupPlan: "Creates a backup plan from a name, rules and optional tags.",
  ListBackupPlans: "Lists the active backup plans of the account.",
  CreateBackupSelection: "Assigns a set of resources to a backup plan.",
  ListBackupSelections: "Lists the resource selections attached to a backup plan.",
  CreateBackupVault: "Creates a logical container where backups are stored.",
  DeleteBackupVault: "Deletes an empty backup vault identified by its name.",
  DescribeBackupVault: "Returns metadata about a backup vault.",
  CreateFramework: "Creates an audit framework from one or more controls.",
  ListFrameworks: "Lists the audit frameworks of the account and region.",
  CreateLegalHold: "Creates a legal hold on recovery points matching the selection.",
  ListLegalHolds: "Lists active and previous legal holds.",
  CreateReportPlan: "Creates a report plan that defines report contents and delivery.",
  ListReportPlans: "Lists the report plans of the account.",
  DeleteBackupPlan: "Deletes a backup plan and its current version.",
  UpdateBackupPlan: "Updates an existing backup plan and returns a new version id.",
  DeleteBackupSelection: "Deletes a resource selection from a backup plan.",
  GetBackupSelection: "Returns a resource selection and its metadata.",
  DeleteBackupVaultAccessPolicy: "Deletes the access policy of a backup vault.",
  GetBackupVaultAccessPolicy: "Returns the access policy document of a backup vault.",
  PutBackupVaultAccessPolicy: "Sets the resource-based access policy of a backup vault.",
  DeleteBackupVaultLockConfiguration: "Deletes the Vault Lock configuration of a vault.",
  PutBackupVaultLockConfiguration: "Applies Vault Lock retention settings to a vault.",
  DeleteBackupVaultNotifications: "Deletes the event notifications of a backup vault.",
  GetBackupVaultNotifications: "Returns the event notifications of a backup vault.",
  PutBackupVaultNotifications: "Turns on SNS notifications for a backup vault.",
  DeleteFramework: "Deletes an audit framework by name.",
  DescribeFramework: "Returns the details of an audit framework.",
  UpdateFramework: "Updates an existing audit framework.",
  DeleteRecoveryPoint: "Deletes a recovery point from a backup vault.",
  DescribeRecoveryPoint: "Returns metadata of a recovery point.",
  UpdateRecoveryPointLifecycle: "Sets the transition and expiry lifecycle of a recovery point.",
  DeleteReportPlan: "Deletes a report plan by name.",
  DescribeReportPlan: "Returns the details of a report plan.",
  UpdateReportPlan: "Updates an existing report plan.",
  DescribeBackupJob: "Returns the details of a backup job.",
  StopBackupJob: "Attempts to cancel a running backup job.",
  DescribeCopyJob: "Returns the details of a copy job.",
  DescribeGlobalSettings: "Returns cross-account backup opt-in settings.",
  UpdateGlobalSettings: "Updates cross-account backup opt-in settings.",
  DescribeProtectedResource: "Returns information about a saved resource.",
  DescribeRegionSettings: "Returns the service opt-in settings of the region.",
  UpdateRegionSettings: "Updates the service opt-in settings of the region.",
  DescribeReportJob: "Returns the details of a report job.",
  DescribeRestoreJob: "Returns the details of a restore job.",
  DisassociateRecoveryPoint: "Releases a continuous backup recovery point to its source service.",
  DisassociateRecoveryPointFromParent: "Removes a nested recovery point from its parent.",
  ExportBackupPlanTemplate: "Exports a backup plan as a reusable template.",
  GetBackupPlan: "Returns a backup plan document and its metadata.",
  GetBackupPlanFromJSON: "Converts a backup plan template JSON document into a plan.",
  GetBackupPlanFromTemplate: "Returns a stored template as a backup plan.",
  GetLegalHold: "Returns the details of a legal hold.",
  GetRecoveryPointRestoreMetadata: "Returns the restore metadata of a recovery point.",
  GetSupportedResourceTypes: "Returns the resource types supported by Backup.",
  ListBackupJobs: "Lists backup jobs of the account, filterable by state and resource.",
  ListBackupPlanTemplates: "Lists the stored backup plan templates.",
  ListBackupPlanVersions: "Lists the versions of a backup plan.",
  ListBackupVaults: "Lists the backup vaults of the account.",
  ListCopyJobs: "Lists copy jobs, filterable by state and destination vault.",
  ListProtectedResources: "Lists the resources successfully backed up by Backup.",
  ListRecoveryPointsByBackupVault: "Lists the recovery points stored in a backup vault.",
  ListRecoveryPointsByLegalHold: "Lists the recovery point ARNs held by a legal hold.",
  ListRecoveryPointsByResource: "Lists the recovery points of one resource ARN.",
  ListReportJobs: "Lists report jobs, filterable by report plan and status.",
  ListRestoreJobs: "Lists restore jobs of the account.",
  ListTags: "Lists the tags of a recovery point, backup plan or vault.",
  StartBackupJob: "Starts an on-demand backup job for a resource.",
  StartCopyJob: "Starts a one-time copy of a recovery point into another vault.",
  StartReportJob: "Starts an on-demand report job for a report plan.",
  StartRestoreJob: "Starts a restore job from a recovery point.",
  TagResource: "Assigns tags to a recovery point, backup plan or vault.",
  UntagResource: "Removes tag keys from a recovery point, backup plan or vault.",
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BackupClient) => Promise<JsonObject>;
}

/** Builds the strict input schema of one operation. */
export function inputSchemaFor(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .string()
      .min(1)
      .describe(PATH_PARAM_DESCRIPTIONS[name] ?? `Value of the ${name} path parameter.`);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  return z.object(shape).strict();
}

/** Splits validated tool input into SDK operation input. */
export function toOperationInput(input: JsonObject, path: string): OperationInput {
  const reserved = new Set(pathParamNames(path));
  const operation: OperationInput = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "query" && value !== undefined && typeof value === "object") {
      for (const [qk, qv] of Object.entries(value as JsonObject)) {
        operation[qk] = qv;
      }
      continue;
    }
    if (key === "body") {
      if (value !== undefined) {
        operation.body = value as JsonObject;
      }
      continue;
    }
    if (reserved.has(key)) {
      operation[key] = value;
    }
  }
  return operation;
}

let sharedClient: BackupClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BackupClient {
  if (sharedClient === null) {
    sharedClient = createClient();
  }
  return sharedClient;
}

function defineTool(operationId: OperationId, method: string, path: string): McpTool {
  const inputSchema = inputSchemaFor(path);
  return {
    name: operationId,
    description: DESCRIPTIONS[operationId] ?? `${operationId} operation of the AWS Backup API.`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: BackupClient): Promise<JsonObject> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const options: RequestOptions = {};
      return active.call(operationId, toOperationInput(parsed, path), options);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map(([operationId, method, path]) =>
  defineTool(operationId, method, path)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: BackupClient
): Promise<JsonObject> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
