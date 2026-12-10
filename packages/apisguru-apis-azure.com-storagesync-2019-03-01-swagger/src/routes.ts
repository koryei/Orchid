/**
 * Canonical path templates and the compact route table of the
 * Microsoft Storage Sync 2019-03-01 API.
 *
 * Shared by the SDK client and the MCP server so the two can never drift
 * apart from the OpenAPI document.
 */

/** Subscription scope. */
export const ROOT = "/subscriptions/{subscriptionId}";
/** Resource provider namespace. */
export const RP = "/providers/Microsoft.StorageSync";
/** Resource group scope. */
export const RG = `${ROOT}/resourceGroups/{resourceGroupName}`;
/** Storage Sync Service scope. */
export const SSS = `${RG}${RP}/storageSyncServices/{storageSyncServiceName}`;
/** Sync Group scope. */
export const SG = `${SSS}/syncGroups/{syncGroupName}`;
/** Cloud Endpoint scope. */
export const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
/** Server Endpoint scope. */
export const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
/** Registered Server scope. */
export const RS = `${SSS}/registeredServers/{serverId}`;
/** Workflow scope. */
export const WF = `${SSS}/workflows/{workflowId}`;

/** Provider operation catalogue. */
export const OPERATIONS = `${RP}/operations`;
/** Namespace name-availability probe. */
export const CHECK_NAME = `${ROOT}${RP}/locations/{locationName}/checkNameAvailability`;
/** Storage Sync Services of one subscription. */
export const SERVICES_BY_SUB = `${ROOT}${RP}/storageSyncServices`;
/** Long-running workflow operation status. */
export const OPERATION_STATUS = `${RG}${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`;
/** Storage Sync Services of one resource group. */
export const SERVICES_BY_RG = `${RG}${RP}/storageSyncServices`;
/** Registered servers of a service. */
export const REGISTERED_SERVERS = `${SSS}/registeredServers`;
/** Certificate rollover of a registered server. */
export const REGISTERED_SERVER_ROLLOVER = `${RS}/triggerRollover`;
/** Sync groups of a service. */
export const SYNC_GROUPS = `${SSS}/syncGroups`;
/** Cloud endpoints of a sync group. */
export const CLOUD_ENDPOINTS = `${SG}/cloudEndpoints`;
/** Cloud endpoint post-backup action. */
export const CE_POST_BACKUP = `${CE}/postbackup`;
/** Cloud endpoint post-restore action. */
export const CE_POST_RESTORE = `${CE}/postrestore`;
/** Cloud endpoint pre-backup action. */
export const CE_PRE_BACKUP = `${CE}/prebackup`;
/** Cloud endpoint pre-restore action. */
export const CE_PRE_RESTORE = `${CE}/prerestore`;
/** Cloud endpoint restore heartbeat action. */
export const CE_RESTORE_HEARTBEAT = `${CE}/restoreheartbeat`;
/** Cloud endpoint change detection action. */
export const CE_CHANGE_DETECTION = `${CE}/triggerChangeDetection`;
/** Server endpoints of a sync group. */
export const SERVER_ENDPOINTS = `${SG}/serverEndpoints`;
/** Server endpoint recall action. */
export const SE_RECALL = `${SE}/recallAction`;
/** Workflows of a service. */
export const WORKFLOWS = `${SSS}/workflows`;
/** Workflow abort action. */
export const WF_ABORT = `${WF}/abort`;

/** Compact route table: `[method, path, operationId]` for every OpenAPI operation. */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["POST", CHECK_NAME, "StorageSyncServices_CheckNameAvailability"],
  ["GET", SERVICES_BY_SUB, "StorageSyncServices_ListBySubscription"],
  ["GET", OPERATION_STATUS, "OperationStatus_Get"],
  ["GET", SERVICES_BY_RG, "StorageSyncServices_ListByResourceGroup"],
  ["DELETE", SSS, "StorageSyncServices_Delete"],
  ["GET", SSS, "StorageSyncServices_Get"],
  ["PATCH", SSS, "StorageSyncServices_Update"],
  ["PUT", SSS, "StorageSyncServices_Create"],
  ["GET", REGISTERED_SERVERS, "RegisteredServers_ListByStorageSyncService"],
  ["DELETE", RS, "RegisteredServers_Delete"],
  ["GET", RS, "RegisteredServers_Get"],
  ["PUT", RS, "RegisteredServers_Create"],
  ["POST", REGISTERED_SERVER_ROLLOVER, "RegisteredServers_triggerRollover"],
  ["GET", SYNC_GROUPS, "SyncGroups_ListByStorageSyncService"],
  ["DELETE", SG, "SyncGroups_Delete"],
  ["GET", SG, "SyncGroups_Get"],
  ["PUT", SG, "SyncGroups_Create"],
  ["GET", CLOUD_ENDPOINTS, "CloudEndpoints_ListBySyncGroup"],
  ["DELETE", CE, "CloudEndpoints_Delete"],
  ["GET", CE, "CloudEndpoints_Get"],
  ["PUT", CE, "CloudEndpoints_Create"],
  ["POST", CE_POST_BACKUP, "CloudEndpoints_PostBackup"],
  ["POST", CE_POST_RESTORE, "CloudEndpoints_PostRestore"],
  ["POST", CE_PRE_BACKUP, "CloudEndpoints_PreBackup"],
  ["POST", CE_PRE_RESTORE, "CloudEndpoints_PreRestore"],
  ["POST", CE_RESTORE_HEARTBEAT, "CloudEndpoints_restoreheartbeat"],
  ["POST", CE_CHANGE_DETECTION, "CloudEndpoints_TriggerChangeDetection"],
  ["GET", SERVER_ENDPOINTS, "ServerEndpoints_ListBySyncGroup"],
  ["DELETE", SE, "ServerEndpoints_Delete"],
  ["GET", SE, "ServerEndpoints_Get"],
  ["PATCH", SE, "ServerEndpoints_Update"],
  ["PUT", SE, "ServerEndpoints_Create"],
  ["POST", SE_RECALL, "ServerEndpoints_recallAction"],
  ["GET", WORKFLOWS, "Workflows_ListByStorageSyncService"],
  ["GET", WF, "Workflows_Get"],
  ["POST", WF_ABORT, "Workflows_Abort"],
];
