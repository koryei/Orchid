/**
 * Compact route table for the Azure Batch Management API.
 *
 * Every OpenAPI operation is one short row: `[METHOD, path, operationId]`.
 * The SDK manifest and the MCP tool catalogue are both derived from it, which
 * keeps 100% endpoint parity a structural property instead of a manual list.
 */
import type { EndpointSpec } from "./types";

const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCOUNTS = `${GROUP}/providers/Microsoft.Batch/batchAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const APP = `${ACCOUNT}/applications/{applicationName}`;
const PACKAGE = `${APP}/versions/{versionName}`;
const CERT = `${ACCOUNT}/certificates/{certificateName}`;
const POOL = `${ACCOUNT}/pools/{poolName}`;
const OPERATIONS = "/providers/Microsoft.Batch/operations";
const LOCATION = `${SUB}/providers/Microsoft.Batch/locations/{locationName}`;

/** A single route row. */
export type Route = readonly [method: string, path: string, operationId: string];

/** Every operation defined in the OpenAPI document. */
export const ROUTES: readonly Route[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", `${SUB}/providers/Microsoft.Batch/batchAccounts`, "BatchAccount_List"],
  ["POST", `${LOCATION}/checkNameAvailability`, "Location_CheckNameAvailability"],
  ["GET", `${LOCATION}/quotas`, "Location_GetQuotas"],
  ["GET", ACCOUNTS, "BatchAccount_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "BatchAccount_Delete"],
  ["GET", ACCOUNT, "BatchAccount_Get"],
  ["PATCH", ACCOUNT, "BatchAccount_Update"],
  ["PUT", ACCOUNT, "BatchAccount_Create"],
  ["GET", `${ACCOUNT}/applications`, "Application_List"],
  ["DELETE", APP, "Application_Delete"],
  ["GET", APP, "Application_Get"],
  ["PATCH", APP, "Application_Update"],
  ["PUT", APP, "Application_Create"],
  ["GET", `${APP}/versions`, "ApplicationPackage_List"],
  ["DELETE", PACKAGE, "ApplicationPackage_Delete"],
  ["GET", PACKAGE, "ApplicationPackage_Get"],
  ["PUT", PACKAGE, "ApplicationPackage_Create"],
  ["POST", `${PACKAGE}/activate`, "ApplicationPackage_Activate"],
  ["GET", `${ACCOUNT}/certificates`, "Certificate_ListByBatchAccount"],
  ["DELETE", CERT, "Certificate_Delete"],
  ["GET", CERT, "Certificate_Get"],
  ["PATCH", CERT, "Certificate_Update"],
  ["PUT", CERT, "Certificate_Create"],
  ["POST", `${CERT}/cancelDelete`, "Certificate_CancelDeletion"],
  ["POST", `${ACCOUNT}/listKeys`, "BatchAccount_GetKeys"],
  ["GET", `${ACCOUNT}/pools`, "Pool_ListByBatchAccount"],
  ["DELETE", POOL, "Pool_Delete"],
  ["GET", POOL, "Pool_Get"],
  ["PATCH", POOL, "Pool_Update"],
  ["PUT", POOL, "Pool_Create"],
  ["POST", `${POOL}/disableAutoScale`, "Pool_DisableAutoScale"],
  ["POST", `${POOL}/stopResize`, "Pool_StopResize"],
  ["POST", `${ACCOUNT}/regenerateKeys`, "BatchAccount_RegenerateKey"],
  ["POST", `${ACCOUNT}/syncAutoStorageKeys`, "BatchAccount_SynchronizeAutoStorageKeys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Path template of the Batch account collection. */
export const ACCOUNT_PATH = ACCOUNT;
/** Path template of a single application. */
export const APPLICATION_PATH = APP;
/** Path template of a single application package. */
export const PACKAGE_PATH = PACKAGE;
/** Path template of a single certificate. */
export const CERTIFICATE_PATH = CERT;
/** Path template of a single pool. */
export const POOL_PATH = POOL;
/** Path template of the provider operations collection. */
export const OPERATIONS_PATH = OPERATIONS;
/** Path template of a subscription location. */
export const LOCATION_PATH = LOCATION;
/** Path template of the subscription-wide Batch account collection. */
export const SUBSCRIPTION_ACCOUNTS_PATH = `${SUB}/providers/Microsoft.Batch/batchAccounts`;
/** Path template of the resource-group Batch account collection. */
export const GROUP_ACCOUNTS_PATH = ACCOUNTS;
