/** Path templates of the Azure Batch Management API (api-version 2017-09-01). */
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const ACCOUNT = `${RESOURCE_GROUP}/providers/Microsoft.Batch/batchAccounts/{accountName}`;
const APPLICATION = `${ACCOUNT}/applications/{applicationId}`;
const PACKAGE = `${APPLICATION}/versions/{version}`;
const CERTIFICATE = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;
const LOCATION = `${SUBSCRIPTION}/providers/Microsoft.Batch/locations/{locationName}`;

export const API_PATHS = {
  operations: "/providers/Microsoft.Batch/operations",
  accounts: `${SUBSCRIPTION}/providers/Microsoft.Batch/batchAccounts`,
  checkNameAvailability: `${LOCATION}/checkNameAvailability`,
  quotas: `${LOCATION}/quotas`,
  resourceGroupAccounts: `${RESOURCE_GROUP}/providers/Microsoft.Batch/batchAccounts`,
  account: ACCOUNT,
  applications: `${ACCOUNT}/applications`,
  application: APPLICATION,
  package: PACKAGE,
  activate: `${PACKAGE}/activate`,
  certificates: `${ACCOUNT}/certificates`,
  certificate: CERTIFICATE,
  cancelDelete: `${CERTIFICATE}/cancelDelete`,
  listKeys: `${ACCOUNT}/listKeys`,
  pools: `${ACCOUNT}/pools`,
  pool: POOL,
  disableAutoScale: `${POOL}/disableAutoScale`,
  stopResize: `${POOL}/stopResize`,
  regenerateKeys: `${ACCOUNT}/regenerateKeys`,
  syncAutoStorageKeys: `${ACCOUNT}/syncAutoStorageKeys`,
} as const;

/** One OpenAPI operation: HTTP method, path template and operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINTS: readonly EndpointRow[] = [
  ["GET", API_PATHS.operations, "Operations_List"],
  ["GET", API_PATHS.accounts, "BatchAccount_List"],
  ["POST", API_PATHS.checkNameAvailability, "Location_CheckNameAvailability"],
  ["GET", API_PATHS.quotas, "Location_GetQuotas"],
  ["GET", API_PATHS.resourceGroupAccounts, "BatchAccount_ListByResourceGroup"],
  ["DELETE", API_PATHS.account, "BatchAccount_Delete"],
  ["GET", API_PATHS.account, "BatchAccount_Get"],
  ["PATCH", API_PATHS.account, "BatchAccount_Update"],
  ["PUT", API_PATHS.account, "BatchAccount_Create"],
  ["GET", API_PATHS.applications, "Application_List"],
  ["DELETE", API_PATHS.application, "Application_Delete"],
  ["GET", API_PATHS.application, "Application_Get"],
  ["PATCH", API_PATHS.application, "Application_Update"],
  ["PUT", API_PATHS.application, "Application_Create"],
  ["DELETE", API_PATHS.package, "ApplicationPackage_Delete"],
  ["GET", API_PATHS.package, "ApplicationPackage_Get"],
  ["PUT", API_PATHS.package, "ApplicationPackage_Create"],
  ["POST", API_PATHS.activate, "ApplicationPackage_Activate"],
  ["GET", API_PATHS.certificates, "Certificate_ListByBatchAccount"],
  ["DELETE", API_PATHS.certificate, "Certificate_Delete"],
  ["GET", API_PATHS.certificate, "Certificate_Get"],
  ["PATCH", API_PATHS.certificate, "Certificate_Update"],
  ["PUT", API_PATHS.certificate, "Certificate_Create"],
  ["POST", API_PATHS.cancelDelete, "Certificate_CancelDeletion"],
  ["POST", API_PATHS.listKeys, "BatchAccount_GetKeys"],
  ["GET", API_PATHS.pools, "Pool_ListByBatchAccount"],
  ["DELETE", API_PATHS.pool, "Pool_Delete"],
  ["GET", API_PATHS.pool, "Pool_Get"],
  ["PATCH", API_PATHS.pool, "Pool_Update"],
  ["PUT", API_PATHS.pool, "Pool_Create"],
  ["POST", API_PATHS.disableAutoScale, "Pool_DisableAutoScale"],
  ["POST", API_PATHS.stopResize, "Pool_StopResize"],
  ["POST", API_PATHS.regenerateKeys, "BatchAccount_RegenerateKey"],
  ["POST", API_PATHS.syncAutoStorageKeys, "BatchAccount_SynchronizeAutoStorageKeys"],
];

/** `Pool_StopResize` -> `poolStopResize`, the SDK method name of an operation. */
export function methodName(operationId: string): string {
  const [resource = "", action = ""] = operationId.split("_");
  const head = resource.charAt(0).toLowerCase() + resource.slice(1);
  return action.length === 0 ? head : `${head}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}
