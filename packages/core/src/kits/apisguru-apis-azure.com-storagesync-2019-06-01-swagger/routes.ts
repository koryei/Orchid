/**
 * Operation catalogue of the Storage Sync API.
 *
 * Every endpoint is one row of `OPERATIONS`, and the shared ARM path fragments
 * are declared once, so the SDK manifest, the generated client methods and the
 * MCP tools are all built from the same table.
 */

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const RP = `${RG}/providers/Microsoft.StorageSync`;
const SVC = `${RP}/storageSyncServices/{storageSyncServiceName}`;
const SYNC = `${SVC}/syncGroups/{syncGroupName}`;
const CLOUD = `${SYNC}/cloudEndpoints/{cloudEndpointName}`;
const SERVER = `${SYNC}/serverEndpoints/{serverEndpointName}`;
const REG = `${SVC}/registeredServers/{serverId}`;
const WF = `${SVC}/workflows/{workflowId}`;

/**
 * Every `(operationId, method, path)` triple of the OpenAPI document.
 * Order mirrors the document and covers 100% of its operations.
 */
export const OPERATIONS = [
  ["Operations_List", "GET", "/providers/Microsoft.StorageSync/operations"],
  ["StorageSyncServices_CheckNameAvailability", "POST", `${SUB}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`],
  ["StorageSyncServices_ListBySubscription", "GET", `${SUB}/providers/Microsoft.StorageSync/storageSyncServices`],
  ["OperationStatus_Get", "GET", `${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`],
  ["StorageSyncServices_ListByResourceGroup", "GET", `${RP}/storageSyncServices`],
  ["StorageSyncServices_Delete", "DELETE", SVC],
  ["StorageSyncServices_Get", "GET", SVC],
  ["StorageSyncServices_Update", "PATCH", SVC],
  ["StorageSyncServices_Create", "PUT", SVC],
  ["RegisteredServers_ListByStorageSyncService", "GET", `${SVC}/registeredServers`],
  ["RegisteredServers_Delete", "DELETE", REG],
  ["RegisteredServers_Get", "GET", REG],
  ["RegisteredServers_Create", "PUT", REG],
  ["RegisteredServers_triggerRollover", "POST", `${REG}/triggerRollover`],
  ["SyncGroups_ListByStorageSyncService", "GET", `${SVC}/syncGroups`],
  ["SyncGroups_Delete", "DELETE", SYNC],
  ["SyncGroups_Get", "GET", SYNC],
  ["SyncGroups_Create", "PUT", SYNC],
  ["CloudEndpoints_ListBySyncGroup", "GET", `${SYNC}/cloudEndpoints`],
  ["CloudEndpoints_Delete", "DELETE", CLOUD],
  ["CloudEndpoints_Get", "GET", CLOUD],
  ["CloudEndpoints_Create", "PUT", CLOUD],
  ["CloudEndpoints_PostBackup", "POST", `${CLOUD}/postbackup`],
  ["CloudEndpoints_PostRestore", "POST", `${CLOUD}/postrestore`],
  ["CloudEndpoints_PreBackup", "POST", `${CLOUD}/prebackup`],
  ["CloudEndpoints_PreRestore", "POST", `${CLOUD}/prerestore`],
  ["CloudEndpoints_restoreheartbeat", "POST", `${CLOUD}/restoreheartbeat`],
  ["CloudEndpoints_TriggerChangeDetection", "POST", `${CLOUD}/triggerChangeDetection`],
  ["ServerEndpoints_ListBySyncGroup", "GET", `${SYNC}/serverEndpoints`],
  ["ServerEndpoints_Delete", "DELETE", SERVER],
  ["ServerEndpoints_Get", "GET", SERVER],
  ["ServerEndpoints_Update", "PATCH", SERVER],
  ["ServerEndpoints_Create", "PUT", SERVER],
  ["ServerEndpoints_recallAction", "POST", `${SERVER}/recallAction`],
  ["Workflows_ListByStorageSyncService", "GET", `${SVC}/workflows`],
  ["Workflows_Get", "GET", WF],
  ["Workflows_Abort", "POST", `${WF}/abort`],
] as const;

/** Identifier of a known operation. */
export type OperationId = (typeof OPERATIONS)[number][0];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** camelCase method name of an operation id (`SyncGroups_Get` -> `syncGroupsGet`). */
export function methodName(id: string): string {
  const [head = "", ...rest] = id.split("_");
  return (
    head.charAt(0).toLowerCase() +
    head.slice(1) +
    rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("")
  );
}

/** Placeholders present in an OpenAPI path template, in declaration order. */
export function pathParameterNames(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}
