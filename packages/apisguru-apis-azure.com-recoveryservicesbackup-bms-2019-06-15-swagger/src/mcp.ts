import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the backup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-bms-2019-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2019-06-15.");

const subscriptionFields = {
  subscriptionId: z.string().min(1).describe("The subscription Id."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group where the recovery services vault is present."),
  vaultName: z.string().min(1).describe("The name of the recovery services vault."),
  apiVersion: apiVersionField,
};

const subscriptionScopeSchema = z.object(subscriptionFields).strict();

const protectedItemFields = {
  ...subscriptionFields,
  fabricName: z.string().min(1).describe("Fabric name associated with the backed up item."),
  containerName: z.string().min(1).describe("Container name associated with the backed up item."),
  protectedItemName: z.string().min(1).describe("Backed up item name."),
};

const protectedItemScopeSchema = z.object(protectedItemFields).strict();

const recoveryPointScopeSchema = z
  .object({
    ...protectedItemFields,
    recoveryPointId: z.string().min(1).describe("Recovery point ID of the backed up data."),
  })
  .strict();

const filterField = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter options, e.g. backupManagementType eq 'AzureIaasVM'.");

const skipTokenField = z.string().min(1).optional().describe("skipToken pagination filter.");

const operationIdField = z
  .string()
  .min(1)
  .describe("Operation ID of the asynchronous operation whose result is fetched.");

const jobNameField = z.string().min(1).describe("Name of the backup job.");

const policyNameField = z.string().min(1).describe("Name of the backup policy.");

const bodyField = z
  .record(z.string(), z.unknown())
  .describe("ARM resource payload forwarded as the JSON request body.");

/** Description of one tool before it is bound to a client and endpoint. */
interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function endpoint(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function bindTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  definition: ToolDefinition<Schema>
): McpTool {
  const spec = endpoint(definition.operationId);
  return {
    name: definition.name,
    description: definition.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) =>
      run(definition.inputSchema, input, (parsed) => definition.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    bindTool(client, {
      name: "protected_items_delete",
      description:
        "Disable backup of an item within a container (DELETE protectedItems). Asynchronous: poll protected_item_operation_results_get.",
      operationId: "ProtectedItems_Delete",
      inputSchema: protectedItemScopeSchema,
      execute: (sdk, input) => sdk.protectedItemsDelete(input),
    }),
    bindTool(client, {
      name: "protected_items_get",
      description:
        "Fetch the details of one backed up item (GET protectedItems) with optional OData filter.",
      operationId: "ProtectedItems_Get",
      inputSchema: protectedItemScopeSchema.extend({ filter: filterField }).strict(),
      execute: (sdk, input) => sdk.protectedItemsGet(input),
    }),
    bindTool(client, {
      name: "protected_items_create_or_update",
      description:
        "Enable backup of an item or modify its backup policy (PUT protectedItems). Asynchronous.",
      operationId: "ProtectedItems_CreateOrUpdate",
      inputSchema: protectedItemScopeSchema.extend({ body: bodyField }).strict(),
      execute: (sdk, input) => sdk.protectedItemsCreateOrUpdate(input, input.body),
    }),
    bindTool(client, {
      name: "protected_item_operation_results_get",
      description:
        "Fetch the result of an operation on a backup item (GET protectedItems/operationResults/{operationId}).",
      operationId: "ProtectedItemOperationResults_Get",
      inputSchema: protectedItemScopeSchema.extend({ operationId: operationIdField }).strict(),
      execute: (sdk, input) => sdk.protectedItemOperationResultsGet(input),
    }),
    bindTool(client, {
      name: "recovery_points_list",
      description: "List the backup copies of a backed up item (GET recoveryPoints).",
      operationId: "RecoveryPoints_List",
      inputSchema: protectedItemScopeSchema.extend({ filter: filterField }).strict(),
      execute: (sdk, input) => sdk.recoveryPointsList(input),
    }),
    bindTool(client, {
      name: "recovery_points_get",
      description: "Fetch one backup copy identified by recovery point ID (GET recoveryPoints/{id}).",
      operationId: "RecoveryPoints_Get",
      inputSchema: recoveryPointScopeSchema,
      execute: (sdk, input) => sdk.recoveryPointsGet(input),
    }),
    bindTool(client, {
      name: "restores_trigger",
      description:
        "Restore the specified backed up data (POST recoveryPoints/{id}/restore). Asynchronous.",
      operationId: "Restores_Trigger",
      inputSchema: recoveryPointScopeSchema.extend({ body: bodyField }).strict(),
      execute: (sdk, input) => sdk.restoresTrigger(input, input.body),
    }),
    bindTool(client, {
      name: "backup_jobs_list",
      description: "List backup jobs of a vault with OData and skipToken filtering (GET backupJobs).",
      operationId: "BackupJobs_List",
      inputSchema: subscriptionScopeSchema
        .extend({ filter: filterField, skipToken: skipTokenField })
        .strict(),
      execute: (sdk, input) => sdk.backupJobsList(input),
    }),
    bindTool(client, {
      name: "export_jobs_operation_results_get",
      description:
        "Fetch the export-jobs operation result containing the blob URL and SAS key (GET backupJobs/operationResults/{operationId}).",
      operationId: "ExportJobsOperationResults_Get",
      inputSchema: subscriptionScopeSchema.extend({ operationId: operationIdField }).strict(),
      execute: (sdk, input) => sdk.exportJobsOperationResultsGet(input),
    }),
    bindTool(client, {
      name: "job_details_get",
      description: "Fetch extended information about one job (GET backupJobs/{jobName}).",
      operationId: "JobDetails_Get",
      inputSchema: subscriptionScopeSchema.extend({ jobName: jobNameField }).strict(),
      execute: (sdk, input) => sdk.jobDetailsGet(input),
    }),
    bindTool(client, {
      name: "job_cancellations_trigger",
      description:
        "Cancel a job (POST backupJobs/{jobName}/cancel). Asynchronous: poll job_operation_results_get.",
      operationId: "JobCancellations_Trigger",
      inputSchema: subscriptionScopeSchema.extend({ jobName: jobNameField }).strict(),
      execute: (sdk, input) => sdk.jobCancellationsTrigger(input),
    }),
    bindTool(client, {
      name: "job_operation_results_get",
      description: "Fetch the result of a job operation (GET backupJobs/{jobName}/operationResults/{operationId}).",
      operationId: "JobOperationResults_Get",
      inputSchema: subscriptionScopeSchema
        .extend({ jobName: jobNameField, operationId: operationIdField })
        .strict(),
      execute: (sdk, input) => sdk.jobOperationResultsGet(input),
    }),
    bindTool(client, {
      name: "jobs_export",
      description: "Trigger an export of jobs matching an OData filter (POST backupJobsExport).",
      operationId: "Jobs_Export",
      inputSchema: subscriptionScopeSchema.extend({ filter: filterField }).strict(),
      execute: (sdk, input) => sdk.jobsExport(input),
    }),
    bindTool(client, {
      name: "backup_policies_list",
      description: "List the backup policies associated with a vault (GET backupPolicies).",
      operationId: "BackupPolicies_List",
      inputSchema: subscriptionScopeSchema.extend({ filter: filterField }).strict(),
      execute: (sdk, input) => sdk.backupPoliciesList(input),
    }),
    bindTool(client, {
      name: "protection_policies_get",
      description: "Fetch the details of one protection policy (GET backupPolicies/{policyName}).",
      operationId: "ProtectionPolicies_Get",
      inputSchema: subscriptionScopeSchema.extend({ policyName: policyNameField }).strict(),
      execute: (sdk, input) => sdk.protectionPoliciesGet(input),
    }),
    bindTool(client, {
      name: "protection_policies_create_or_update",
      description:
        "Create or modify a backup policy (PUT backupPolicies/{policyName}). Asynchronous.",
      operationId: "ProtectionPolicies_CreateOrUpdate",
      inputSchema: subscriptionScopeSchema
        .extend({ policyName: policyNameField, body: bodyField })
        .strict(),
      execute: (sdk, input) => sdk.protectionPoliciesCreateOrUpdate(input, input.body),
    }),
    bindTool(client, {
      name: "protection_policy_operation_results_get",
      description:
        "Fetch the result of a protection policy operation (GET backupPolicies/{policyName}/operationResults/{operationId}).",
      operationId: "ProtectionPolicyOperationResults_Get",
      inputSchema: subscriptionScopeSchema
        .extend({ policyName: policyNameField, operationId: operationIdField })
        .strict(),
      execute: (sdk, input) => sdk.protectionPolicyOperationResultsGet(input),
    }),
    bindTool(client, {
      name: "backup_protected_items_list",
      description: "List every item backed up within a vault (GET backupProtectedItems).",
      operationId: "BackupProtectedItems_List",
      inputSchema: subscriptionScopeSchema
        .extend({ filter: filterField, skipToken: skipTokenField })
        .strict(),
      execute: (sdk, input) => sdk.backupProtectedItemsList(input),
    }),
    bindTool(client, {
      name: "operation_validate",
      description:
        "Validate a restore operation for a backed up item (POST backupValidateOperation). Synchronous.",
      operationId: "Operation_Validate",
      inputSchema: subscriptionScopeSchema.extend({ body: bodyField }).strict(),
      execute: (sdk, input) => sdk.operationValidate(input, input.body),
    }),
    bindTool(client, {
      name: "backup_resource_vault_configs_get",
      description: "Fetch the vault backup configuration (GET backupconfig/vaultconfig).",
      operationId: "BackupResourceVaultConfigs_Get",
      inputSchema: subscriptionScopeSchema,
      execute: (sdk, input) => sdk.backupResourceVaultConfigsGet(input),
    }),
    bindTool(client, {
      name: "backup_resource_vault_configs_update",
      description: "Update the vault security configuration (PATCH backupconfig/vaultconfig).",
      operationId: "BackupResourceVaultConfigs_Update",
      inputSchema: subscriptionScopeSchema.extend({ body: bodyField }).strict(),
      execute: (sdk, input) => sdk.backupResourceVaultConfigsUpdate(input, input.body),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
