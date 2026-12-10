/**
 * Raw OpenAPI path templates of the Storage Sync 2019-03-01 document.
 *
 * These are the exact `(METHOD, path)` keys declared in
 * `specs/valid/apisguru-apis-azure.com-storagesync-2019-03-01-swagger.json`
 * and are the same keys advertised by `SDK_ENDPOINTS` and `MCP_TOOLS`.
 */

const ROOT = "/subscriptions/{subscriptionId}";
const RP = "/providers/Microsoft.StorageSync";
const SSS = `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices/{storageSyncServiceName}`;
const SG = `${SSS}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const RS = `${SSS}/registeredServers/{serverId}`;
const WF = `${SSS}/workflows/{workflowId}`;

/** Named path templates keyed by the resource scope they address. */
export const PATH_TEMPLATES = {
  operations: `${RP}/operations`,
  checkNameAvailability: `${ROOT}${RP}/locations/{locationName}/checkNameAvailability`,
  storageSyncServicesBySubscription: `${ROOT}${RP}/storageSyncServices`,
  storageSyncServicesByResourceGroup: `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices`,
  operationStatus: `${ROOT}/resourceGroups/{resourceGroupName}${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`,
  storageSyncService: SSS,
  registeredServers: `${SSS}/registeredServers`,
  registeredServer: RS,
  registeredServerRollover: `${RS}/triggerRollover`,
  syncGroups: `${SSS}/syncGroups`,
  syncGroup: SG,
  cloudEndpoints: `${SG}/cloudEndpoints`,
  cloudEndpoint: CE,
  cloudEndpointPostBackup: `${CE}/postbackup`,
  cloudEndpointPostRestore: `${CE}/postrestore`,
  cloudEndpointPreBackup: `${CE}/prebackup`,
  cloudEndpointPreRestore: `${CE}/prerestore`,
  cloudEndpointRestoreHeartbeat: `${CE}/restoreheartbeat`,
  cloudEndpointTriggerChangeDetection: `${CE}/triggerChangeDetection`,
  serverEndpoints: `${SG}/serverEndpoints`,
  serverEndpoint: SE,
  serverEndpointRecallAction: `${SE}/recallAction`,
  workflows: `${SSS}/workflows`,
  workflow: WF,
  workflowAbort: `${WF}/abort`,
} as const;

/** One named path template. */
export type PathTemplateName = keyof typeof PATH_TEMPLATES;
