/**
 * Endpoint table of the Azure Data Box Edge management API (2019-08-01).
 *
 * Every operation is one short row `[method, path, operationId]`. The SDK
 * manifest, the SDK method surface and the MCP catalogue are all expanded
 * from these rows, so an operation is never typed out twice.
 */

/** One OpenAPI operation of the manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row: HTTP method, path template (may be device-relative) and operation id. */
export type Route = readonly [method: string, path: string, operationId: string];

/** Root of the Data Box Edge resource provider under a subscription. */
export const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge";

/** Devices of one resource group (the device-relative path root). */
export const DEVICES = `${SUBSCRIPTION_ROOT.replace(
  "/providers",
  "/resourceGroups/{resourceGroupName}/providers"
)}/dataBoxEdgeDevices`;

/** Operations of the resource provider. */
export const OPERATIONS_PATH = "/providers/Microsoft.DataBoxEdge/operations";

/** Every operation of the OpenAPI document, in Paths object order. */
export const ROUTES: readonly Route[] = [
  ["GET", OPERATIONS_PATH, "Operations_List"],
  ["GET", `${SUBSCRIPTION_ROOT}/dataBoxEdgeDevices`, "Devices_ListBySubscription"],
  ["GET", `${SUBSCRIPTION_ROOT}/skus`, "Skus_List"],
  ["GET", "~", "Devices_ListByResourceGroup"],
  ["DELETE", "~/{deviceName}", "Devices_Delete"],
  ["GET", "~/{deviceName}", "Devices_Get"],
  ["PATCH", "~/{deviceName}", "Devices_Update"],
  ["PUT", "~/{deviceName}", "Devices_CreateOrUpdate"],
  ["GET", "~/{deviceName}/alerts", "Alerts_ListByDataBoxEdgeDevice"],
  ["GET", "~/{deviceName}/alerts/{name}", "Alerts_Get"],
  ["GET", "~/{deviceName}/bandwidthSchedules", "BandwidthSchedules_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/bandwidthSchedules/{name}", "BandwidthSchedules_Delete"],
  ["GET", "~/{deviceName}/bandwidthSchedules/{name}", "BandwidthSchedules_Get"],
  ["PUT", "~/{deviceName}/bandwidthSchedules/{name}", "BandwidthSchedules_CreateOrUpdate"],
  ["POST", "~/{deviceName}/downloadUpdates", "Devices_DownloadUpdates"],
  ["POST", "~/{deviceName}/getExtendedInformation", "Devices_GetExtendedInformation"],
  ["POST", "~/{deviceName}/installUpdates", "Devices_InstallUpdates"],
  ["GET", "~/{deviceName}/jobs/{name}", "Jobs_Get"],
  ["GET", "~/{deviceName}/networkSettings/default", "Devices_GetNetworkSettings"],
  ["GET", "~/{deviceName}/nodes", "Nodes_ListByDataBoxEdgeDevice"],
  ["GET", "~/{deviceName}/operationsStatus/{name}", "OperationsStatus_Get"],
  ["GET", "~/{deviceName}/orders", "Orders_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/orders/default", "Orders_Delete"],
  ["GET", "~/{deviceName}/orders/default", "Orders_Get"],
  ["PUT", "~/{deviceName}/orders/default", "Orders_CreateOrUpdate"],
  ["GET", "~/{deviceName}/roles", "Roles_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/roles/{name}", "Roles_Delete"],
  ["GET", "~/{deviceName}/roles/{name}", "Roles_Get"],
  ["PUT", "~/{deviceName}/roles/{name}", "Roles_CreateOrUpdate"],
  ["POST", "~/{deviceName}/scanForUpdates", "Devices_ScanForUpdates"],
  ["POST", "~/{deviceName}/securitySettings/default/update", "Devices_CreateOrUpdateSecuritySettings"],
  ["GET", "~/{deviceName}/shares", "Shares_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/shares/{name}", "Shares_Delete"],
  ["GET", "~/{deviceName}/shares/{name}", "Shares_Get"],
  ["PUT", "~/{deviceName}/shares/{name}", "Shares_CreateOrUpdate"],
  ["POST", "~/{deviceName}/shares/{name}/refresh", "Shares_Refresh"],
  ["GET", "~/{deviceName}/storageAccountCredentials", "StorageAccountCredentials_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/storageAccountCredentials/{name}", "StorageAccountCredentials_Delete"],
  ["GET", "~/{deviceName}/storageAccountCredentials/{name}", "StorageAccountCredentials_Get"],
  ["PUT", "~/{deviceName}/storageAccountCredentials/{name}", "StorageAccountCredentials_CreateOrUpdate"],
  ["GET", "~/{deviceName}/storageAccounts", "StorageAccounts_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/storageAccounts/{storageAccountName}", "StorageAccounts_Delete"],
  ["GET", "~/{deviceName}/storageAccounts/{storageAccountName}", "StorageAccounts_Get"],
  ["PUT", "~/{deviceName}/storageAccounts/{storageAccountName}", "StorageAccounts_CreateOrUpdate"],
  ["GET", "~/{deviceName}/storageAccounts/{storageAccountName}/containers", "Containers_ListByStorageAccount"],
  [
    "DELETE",
    "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}",
    "Containers_Delete",
  ],
  ["GET", "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", "Containers_Get"],
  [
    "PUT",
    "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}",
    "Containers_CreateOrUpdate",
  ],
  [
    "POST",
    "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}/refresh",
    "Containers_Refresh",
  ],
  ["GET", "~/{deviceName}/triggers", "Triggers_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/triggers/{name}", "Triggers_Delete"],
  ["GET", "~/{deviceName}/triggers/{name}", "Triggers_Get"],
  ["PUT", "~/{deviceName}/triggers/{name}", "Triggers_CreateOrUpdate"],
  ["GET", "~/{deviceName}/updateSummary/default", "Devices_GetUpdateSummary"],
  ["POST", "~/{deviceName}/uploadCertificate", "Devices_UploadCertificate"],
  ["GET", "~/{deviceName}/users", "Users_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/users/{name}", "Users_Delete"],
  ["GET", "~/{deviceName}/users/{name}", "Users_Get"],
  ["PUT", "~/{deviceName}/users/{name}", "Users_CreateOrUpdate"],
];

/** Expand a table path into the absolute OpenAPI path it addresses. */
export function routePath(path: string): string {
  return path.charAt(0) === "~" ? DEVICES + path.slice(1) : path;
}

/**
 * `BandwidthSchedules_CreateOrUpdate` -> `bandwidthSchedulesCreateOrUpdate`.
 * Only the very first character is lowercased so camelCase segments survive.
 */
export function methodName(operationId: string): string {
  const parts = operationId.split("_");
  return parts
    .map((part, index) => {
      if (index === 0) {
        return part.charAt(0).toLowerCase() + part.slice(1);
      }
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

/** 100% of the (METHOD, path) pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path: routePath(path),
  operationId,
}));

/** `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * The `paths` object of the OpenAPI document, keyed by path template.
 *
 * Every path is listed once with the HTTP methods it defines; the manifest in
 * {@link SDK_ENDPOINTS} is derived from it, so the document shape is kept even
 * though the SDK dispatches through a flat route table.
 */
export const DOC_PATHS: Readonly<Record<string, readonly string[]>> = ROUTES.reduce<
  Record<string, string[]>
>((acc, [method, path]) => {
  const key = routePath(path);
  const methods = acc[key] ?? [];
  methods.push(method.toLowerCase());
  acc[key] = methods;
  return acc;
}, {});
