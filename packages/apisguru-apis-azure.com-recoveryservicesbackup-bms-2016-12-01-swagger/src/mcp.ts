import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Json } from "./client";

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

/** Semantic MCP server exposing every operation of the Recovery Services Backup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-bms-2016-12-01-swagger";
const SERVER_VERSION = "2016-12-01";

const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const FABRIC = `${VAULT}/backupFabrics/{fabricName}`;
const CONTAINER = `${FABRIC}/protectionContainers/{containerName}`;
const ITEM = `${CONTAINER}/protectedItems/{protectedItemName}`;
const STORAGE_CONFIG = `${VAULT}/backupstorageconfig/vaultstorageconfig`;

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Resource group containing the Recovery Services vault");
const vaultName = z.string().min(1).describe("Recovery Services vault name");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2016-12-01");
const fabricName = z.string().min(1).describe("Backup fabric name, for example Azure");
const containerName = z.string().min(1).describe("Protection container name");
const protectedItemName = z.string().min(1).describe("Protected item name");
const operationId = z.string().min(1).describe("Operation id from the Location header");
const filter = z.string().min(1).optional().describe("OData filter expression");
const skipToken = z.string().min(1).optional().describe("Pagination skip token");
const body = z.record(z.unknown()).describe("JSON request payload");
const recoveryPointId = z.string().min(1).describe("Recovery point id");

const vault = { subscriptionId, resourceGroupName, vaultName, apiVersion };
const fabric = { ...vault, fabricName };
const container = { ...fabric, containerName };
const item = { ...container, protectedItemName };

function textResult(data: Json): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Json>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny>(
  spec: {
    readonly name: string;
    readonly description: string;
    readonly method: string;
    readonly path: string;
    readonly operationId: string;
  },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Json>
): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "backup_engines_list",
        description: "List backup management servers registered to a Recovery Services vault.",
        method: "GET",
        path: `${VAULT}/backupEngines`,
        operationId: "BackupEngines_List",
      },
      z.object({ ...vault, filter, skipToken }).strict(),
      (p) => client.backupEnginesList(p)
    ),
    defineTool(
      {
        name: "backup_engines_get",
        description: "Get one backup management server registered to a Recovery Services vault.",
        method: "GET",
        path: `${VAULT}/backupEngines/{backupEngineName}`,
        operationId: "BackupEngines_Get",
      },
      z.object({ ...vault, backupEngineName: z.string().min(1), filter, skipToken }).strict(),
      (p) => client.backupEnginesGet(p)
    ),
    defineTool(
      {
        name: "protection_container_refresh_operation_results_get",
        description: "Fetch the result of the container refresh operation started by refreshContainers.",
        method: "GET",
        path: `${FABRIC}/operationResults/{operationId}`,
        operationId: "ProtectionContainerRefreshOperationResults_Get",
      },
      z.object({ ...fabric, operationId }).strict(),
      (p) => client.protectionContainerRefreshOperationResultsGet(p)
    ),
    defineTool(
      {
        name: "protectable_containers_list",
        description: "List containers that can be registered to a Recovery Services vault.",
        method: "GET",
        path: `${FABRIC}/protectableContainers`,
        operationId: "ProtectableContainers_List",
      },
      z.object({ ...fabric, filter }).strict(),
      (p) => client.protectableContainersList(p)
    ),
    defineTool(
      {
        name: "protection_containers_unregister",
        description: "Unregister a protection container from the Recovery Services vault.",
        method: "DELETE",
        path: CONTAINER,
        operationId: "ProtectionContainers_Unregister",
      },
      z.object(container).strict(),
      (p) => client.protectionContainersUnregister(p)
    ),
    defineTool(
      {
        name: "protection_containers_get",
        description: "Get details of a protection container registered to the vault.",
        method: "GET",
        path: CONTAINER,
        operationId: "ProtectionContainers_Get",
      },
      z.object(container).strict(),
      (p) => client.protectionContainersGet(p)
    ),
    defineTool(
      {
        name: "protection_containers_register",
        description: "Register a protection container with the Recovery Services vault.",
        method: "PUT",
        path: CONTAINER,
        operationId: "ProtectionContainers_Register",
      },
      z.object({ ...container, body }).strict(),
      (p) => client.protectionContainersRegister(p, p.body)
    ),
    defineTool(
      {
        name: "protection_containers_inquire",
        description: "Inquire all protectable items under the given protection container.",
        method: "POST",
        path: `${CONTAINER}/inquire`,
        operationId: "ProtectionContainers_Inquire",
      },
      z.object({ ...container, filter }).strict(),
      (p) => client.protectionContainersInquire(p)
    ),
    defineTool(
      {
        name: "backup_workload_items_list",
        description: "List workload items of a protection container with OData filtering and pagination.",
        method: "GET",
        path: `${CONTAINER}/items`,
        operationId: "BackupWorkloadItems_List",
      },
      z.object({ ...container, filter, skipToken }).strict(),
      (p) => client.backupWorkloadItemsList(p)
    ),
    defineTool(
      {
        name: "protection_container_operation_results_get",
        description: "Fetch the result of an operation performed on a protection container.",
        method: "GET",
        path: `${CONTAINER}/operationResults/{operationId}`,
        operationId: "ProtectionContainerOperationResults_Get",
      },
      z.object({ ...container, operationId }).strict(),
      (p) => client.protectionContainerOperationResultsGet(p)
    ),
    defineTool(
      {
        name: "backups_trigger",
        description: "Trigger an on-demand backup for a protected item.",
        method: "POST",
        path: `${ITEM}/backup`,
        operationId: "Backups_Trigger",
      },
      z.object({ ...item, body }).strict(),
      (p) => client.backupsTrigger(p, p.body)
    ),
    defineTool(
      {
        name: "protected_item_operation_statuses_get",
        description: "Fetch the status of an operation triggered on a protected item.",
        method: "GET",
        path: `${ITEM}/operationsStatus/{operationId}`,
        operationId: "ProtectedItemOperationStatuses_Get",
      },
      z.object({ ...item, operationId }).strict(),
      (p) => client.protectedItemOperationStatusesGet(p)
    ),
    defineTool(
      {
        name: "item_level_recovery_connections_provision",
        description: "Provision an iSCSI script for instant item level recovery from a recovery point.",
        method: "POST",
        path: `${ITEM}/recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery`,
        operationId: "ItemLevelRecoveryConnections_Provision",
      },
      z.object({ ...item, recoveryPointId, body }).strict(),
      (p) => client.itemLevelRecoveryConnectionsProvision(p, p.body)
    ),
    defineTool(
      {
        name: "item_level_recovery_connections_revoke",
        description: "Revoke the iSCSI connection previously provisioned for a recovery point.",
        method: "POST",
        path: `${ITEM}/recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery`,
        operationId: "ItemLevelRecoveryConnections_Revoke",
      },
      z.object({ ...item, recoveryPointId }).strict(),
      (p) => client.itemLevelRecoveryConnectionsRevoke(p)
    ),
    defineTool(
      {
        name: "protection_containers_refresh",
        description: "Discover all containers in the subscription that can be backed up to the vault.",
        method: "POST",
        path: `${FABRIC}/refreshContainers`,
        operationId: "ProtectionContainers_Refresh",
      },
      z.object({ ...fabric, filter }).strict(),
      (p) => client.protectionContainersRefresh(p)
    ),
    defineTool(
      {
        name: "backup_operation_results_get",
        description: "Fetch the result of a vault level asynchronous backup operation.",
        method: "GET",
        path: `${VAULT}/backupOperationResults/{operationId}`,
        operationId: "BackupOperationResults_Get",
      },
      z.object({ ...vault, operationId }).strict(),
      (p) => client.backupOperationResultsGet(p)
    ),
    defineTool(
      {
        name: "backup_operation_statuses_get",
        description: "Fetch the status of a vault level asynchronous backup operation.",
        method: "GET",
        path: `${VAULT}/backupOperations/{operationId}`,
        operationId: "BackupOperationStatuses_Get",
      },
      z.object({ ...vault, operationId }).strict(),
      (p) => client.backupOperationStatusesGet(p)
    ),
    defineTool(
      {
        name: "protection_policies_delete",
        description: "Delete a backup policy from the Recovery Services vault.",
        method: "DELETE",
        path: `${VAULT}/backupPolicies/{policyName}`,
        operationId: "ProtectionPolicies_Delete",
      },
      z.object({ ...vault, policyName: z.string().min(1).describe("Backup policy name") }).strict(),
      (p) => client.protectionPoliciesDelete(p)
    ),
    defineTool(
      {
        name: "protection_policy_operation_statuses_get",
        description: "Fetch the status of an asynchronous operation on a backup policy.",
        method: "GET",
        path: `${VAULT}/backupPolicies/{policyName}/operations/{operationId}`,
        operationId: "ProtectionPolicyOperationStatuses_Get",
      },
      z
        .object({
          ...vault,
          policyName: z.string().min(1).describe("Backup policy name"),
          operationId,
        })
        .strict(),
      (p) => client.protectionPolicyOperationStatusesGet(p)
    ),
    defineTool(
      {
        name: "backup_protectable_items_list",
        description: "List protectable objects within the vault with OData filtering and pagination.",
        method: "GET",
        path: `${VAULT}/backupProtectableItems`,
        operationId: "BackupProtectableItems_List",
      },
      z.object({ ...vault, filter, skipToken }).strict(),
      (p) => client.backupProtectableItemsList(p)
    ),
    defineTool(
      {
        name: "backup_protection_containers_list",
        description: "List protection containers registered to the Recovery Services vault.",
        method: "GET",
        path: `${VAULT}/backupProtectionContainers`,
        operationId: "BackupProtectionContainers_List",
      },
      z.object({ ...vault, filter }).strict(),
      (p) => client.backupProtectionContainersList(p)
    ),
    defineTool(
      {
        name: "security_pins_get",
        description: "Fetch the security PIN of the Recovery Services vault.",
        method: "POST",
        path: `${VAULT}/backupSecurityPIN`,
        operationId: "SecurityPINs_Get",
      },
      z.object(vault).strict(),
      (p) => client.securityPinsGet(p)
    ),
    defineTool(
      {
        name: "backup_resource_storage_configs_get",
        description: "Fetch the vault storage configuration.",
        method: "GET",
        path: STORAGE_CONFIG,
        operationId: "BackupResourceStorageConfigs_Get",
      },
      z.object(vault).strict(),
      (p) => client.backupResourceStorageConfigsGet(p)
    ),
    defineTool(
      {
        name: "backup_resource_storage_configs_patch",
        description: "Partially update the vault storage model type.",
        method: "PATCH",
        path: STORAGE_CONFIG,
        operationId: "BackupResourceStorageConfigs_Patch",
      },
      z.object({ ...vault, body }).strict(),
      (p) => client.backupResourceStorageConfigsPatch(p, p.body)
    ),
    defineTool(
      {
        name: "backup_resource_storage_configs_update",
        description: "Update the vault storage model type.",
        method: "PUT",
        path: STORAGE_CONFIG,
        operationId: "BackupResourceStorageConfigs_Update",
      },
      z.object({ ...vault, body }).strict(),
      (p) => client.backupResourceStorageConfigsUpdate(p, p.body)
    ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
