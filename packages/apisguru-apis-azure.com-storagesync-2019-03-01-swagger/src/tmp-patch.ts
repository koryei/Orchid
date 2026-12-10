/**
 * Raw OpenAPI path templates of the Storage Sync 2019-03-01 document.
 *
 * These are the exact `(METHOD, path)` keys declared in
 * `specs/valid/apisguru-apis-azure.com-storagesync-2019-03-01-swagger.json`
 * and are the same keys advertised by `SDK_ENDPOINTS` and `MCP_TOOLS`.
 */
import * as R from "./routes";

/** Named path templates keyed by the resource scope they address. */
export const PATH_TEMPLATES = {
  operations: R.OPERATIONS,
  checkNameAvailability: R.CHECK_NAME,
  storageSyncServicesBySubscription: R.SERVICES_BY_SUB,
  operationStatus: R.OPERATION_STATUS,
  storageSyncServicesByResourceGroup: R.SERVICES_BY_RG,
  storageSyncService: R.SSS,
  registeredServers: R.REGISTERED_SERVERS,
  registeredServer: R.RS,
  registeredServerRollover: R.REGISTERED_SERVER_ROLLOVER,
  syncGroups: R.SYNC_GROUPS,
  syncGroup: R.SG,
  cloudEndpoints: R.CLOUD_ENDPOINTS,
  cloudEndpoint: R.CE,
  cloudEndpointPostBackup: R.CE_POST_BACKUP,
  cloudEndpointPostRestore: R.CE_POST_RESTORE,
  cloudEndpointPreBackup: R.CE_PRE_BACKUP,
  cloudEndpointPreRestore: R.CE_PRE_RESTORE,
  cloudEndpointRestoreHeartbeat: R.CE_RESTORE_HEARTBEAT,
  cloudEndpointTriggerChangeDetection: R.CE_CHANGE_DETECTION,
  serverEndpoints: R.SERVER_ENDPOINTS,
  serverEndpoint: R.SE,
  serverEndpointRecallAction: R.SE_RECALL,
  workflows: R.WORKFLOWS,
  workflow: R.WF,
  workflowAbort: R.WF_ABORT,
} as const;

/** One named path template. */
export type PathTemplateName = keyof typeof PATH_TEMPLATES;
