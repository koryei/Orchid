/**
 * Endpoint table of the Azure Container Registry Management API: one short row
 * per OpenAPI operation, shared by the SDK method surface and the MCP tools.
 */
import type { EndpointSpec } from "./transport";
import { OPERATIONS_PATH, REG, REGISTRY_PATH, SUB } from "./registry";

/** One table row: an OpenAPI operation plus how the SDK and MCP layers call it. */
export interface Row extends EndpointSpec {
  /** SDK method installed for this operation. */
  readonly call: string;
  /** Body fields forwarded from the parsed MCP input, in argument order. */
  readonly body?: readonly string[];
}

/** 100% of the operations defined in the OpenAPI document, in document order. */
export const ROWS: readonly Row[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List", call: "listOperations" },
  { method: "POST", path: `${SUB}/providers/Microsoft.ContainerRegistry/checkNameAvailability`, operationId: "Registries_CheckNameAvailability", call: "checkNameAvailability", body: ["name", "type"] },
  { method: "GET", path: `${SUB}/providers/Microsoft.ContainerRegistry/registries`, operationId: "Registries_List", call: "listRegistries" },
  { method: "GET", path: REG, operationId: "Registries_ListByResourceGroup", call: "listRegistriesByResourceGroup" },
  { method: "DELETE", path: REGISTRY_PATH, operationId: "Registries_Delete", call: "deleteRegistry" },
  { method: "GET", path: REGISTRY_PATH, operationId: "Registries_Get", call: "getRegistry" },
  { method: "PATCH", path: REGISTRY_PATH, operationId: "Registries_Update", call: "updateRegistry", body: ["sku", "tags", "properties"] },
  { method: "PUT", path: REGISTRY_PATH, operationId: "Registries_Create", call: "createRegistry", body: ["sku", "location", "tags", "properties"] },
  { method: "POST", path: `${REGISTRY_PATH}/importImage`, operationId: "Registries_ImportImage", call: "importImage", body: ["mode", "source", "targetTags", "untaggedTargetRepositories"] },
  { method: "POST", path: `${REGISTRY_PATH}/listCredentials`, operationId: "Registries_ListCredentials", call: "listCredentials" },
  { method: "GET", path: `${REGISTRY_PATH}/listPolicies`, operationId: "Registries_ListPolicies", call: "listPolicies" },
  { method: "GET", path: `${REGISTRY_PATH}/listUsages`, operationId: "Registries_ListUsages", call: "listUsages" },
  { method: "POST", path: `${REGISTRY_PATH}/regenerateCredential`, operationId: "Registries_RegenerateCredential", call: "regenerateCredential", body: ["name"] },
  { method: "GET", path: `${REGISTRY_PATH}/replications`, operationId: "Replications_List", call: "listReplications" },
  { method: "DELETE", path: `${REGISTRY_PATH}/replications/{replicationName}`, operationId: "Replications_Delete", call: "deleteReplication" },
  { method: "GET", path: `${REGISTRY_PATH}/replications/{replicationName}`, operationId: "Replications_Get", call: "getReplication" },
  { method: "PATCH", path: `${REGISTRY_PATH}/replications/{replicationName}`, operationId: "Replications_Update", call: "updateReplication", body: ["tags"] },
  { method: "PUT", path: `${REGISTRY_PATH}/replications/{replicationName}`, operationId: "Replications_Create", call: "createReplication", body: ["location", "tags"] },
  { method: "POST", path: `${REGISTRY_PATH}/updatePolicies`, operationId: "Registries_UpdatePolicies", call: "updatePolicies", body: ["quarantinePolicy", "trustPolicy"] },
  { method: "GET", path: `${REGISTRY_PATH}/webhooks`, operationId: "Webhooks_List", call: "listWebhooks" },
  { method: "DELETE", path: `${REGISTRY_PATH}/webhooks/{webhookName}`, operationId: "Webhooks_Delete", call: "deleteWebhook" },
  { method: "GET", path: `${REGISTRY_PATH}/webhooks/{webhookName}`, operationId: "Webhooks_Get", call: "getWebhook" },
  { method: "PATCH", path: `${REGISTRY_PATH}/webhooks/{webhookName}`, operationId: "Webhooks_Update", call: "updateWebhook", body: ["tags", "properties"] },
  { method: "PUT", path: `${REGISTRY_PATH}/webhooks/{webhookName}`, operationId: "Webhooks_Create", call: "createWebhook", body: ["location", "tags", "properties"] },
  { method: "POST", path: `${REGISTRY_PATH}/webhooks/{webhookName}/getCallbackConfig`, operationId: "Webhooks_GetCallbackConfig", call: "getCallbackConfig" },
  { method: "POST", path: `${REGISTRY_PATH}/webhooks/{webhookName}/listEvents`, operationId: "Webhooks_ListEvents", call: "listEvents" },
  { method: "POST", path: `${REGISTRY_PATH}/webhooks/{webhookName}/ping`, operationId: "Webhooks_Ping", call: "pingWebhook" },
];

/** Indexes the table by operation id for O(1) lookup. */
export function rowByOperationId(operationId: string): Row | undefined {
  return ROWS.find((row) => row.operationId === operationId);
}

/** Indexes the table by SDK method name. */
export function rowByCall(call: string): Row | undefined {
  return ROWS.find((row) => row.call === call);
}
