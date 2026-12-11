export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface Endpoint {
  method: HttpMethod;
  path: string;
  operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";

const DEVICES = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`;

const DEVICE = `${DEVICES}/{deviceName}`;

export const ENDPOINTS: Endpoint[] = [
  { method: "GET", path: "/providers/Microsoft.DataBoxEdge/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUBSCRIPTION}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`, operationId: "Devices_ListBySubscription" },
  { method: "GET", path: DEVICES, operationId: "Devices_ListByResourceGroup" },
  { method: "DELETE", path: DEVICE, operationId: "Devices_Delete" },
  { method: "GET", path: DEVICE, operationId: "Devices_Get" },
  { method: "PATCH", path: DEVICE, operationId: "Devices_Update" },
  { method: "PUT", path: DEVICE, operationId: "Devices_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/alerts`, operationId: "Alerts_ListByDataBoxEdgeDevice" },
  { method: "GET", path: `${DEVICE}/alerts/{name}`, operationId: "Alerts_Get" },
  { method: "GET", path: `${DEVICE}/bandwidthSchedules`, operationId: "BandwidthSchedules_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/bandwidthSchedules/{name}`, operationId: "BandwidthSchedules_Delete" },
  { method: "GET", path: `${DEVICE}/bandwidthSchedules/{name}`, operationId: "BandwidthSchedules_Get" },
  { method: "PUT", path: `${DEVICE}/bandwidthSchedules/{name}`, operationId: "BandwidthSchedules_CreateOrUpdate" },
  { method: "POST", path: `${DEVICE}/downloadUpdates`, operationId: "Devices_DownloadUpdates" },
  { method: "POST", path: `${DEVICE}/getExtendedInformation`, operationId: "Devices_GetExtendedInformation" },
  { method: "POST", path: `${DEVICE}/installUpdates`, operationId: "Devices_InstallUpdates" },
  { method: "GET", path: `${DEVICE}/jobs/{name}`, operationId: "Jobs_Get" },
  { method: "GET", path: `${DEVICE}/networkSettings/default`, operationId: "Devices_GetNetworkSettings" },
  { method: "GET", path: `${DEVICE}/operationsStatus/{name}`, operationId: "OperationsStatus_Get" },
  { method: "GET", path: `${DEVICE}/orders`, operationId: "Orders_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/orders/default`, operationId: "Orders_Delete" },
  { method: "GET", path: `${DEVICE}/orders/default`, operationId: "Orders_Get" },
  { method: "PUT", path: `${DEVICE}/orders/default`, operationId: "Orders_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/roles`, operationId: "Roles_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/roles/{name}`, operationId: "Roles_Delete" },
  { method: "GET", path: `${DEVICE}/roles/{name}`, operationId: "Roles_Get" },
  { method: "PUT", path: `${DEVICE}/roles/{name}`, operationId: "Roles_CreateOrUpdate" },
  { method: "POST", path: `${DEVICE}/scanForUpdates`, operationId: "Devices_ScanForUpdates" },
  { method: "POST", path: `${DEVICE}/securitySettings/default/update`, operationId: "Devices_CreateOrUpdateSecuritySettings" },
  { method: "GET", path: `${DEVICE}/shares`, operationId: "Shares_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/shares/{name}`, operationId: "Shares_Delete" },
  { method: "GET", path: `${DEVICE}/shares/{name}`, operationId: "Shares_Get" },
  { method: "PUT", path: `${DEVICE}/shares/{name}`, operationId: "Shares_CreateOrUpdate" },
  { method: "POST", path: `${DEVICE}/shares/{name}/refresh`, operationId: "Shares_Refresh" },
  { method: "GET", path: `${DEVICE}/storageAccountCredentials`, operationId: "StorageAccountCredentials_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/storageAccountCredentials/{name}`, operationId: "StorageAccountCredentials_Delete" },
  { method: "GET", path: `${DEVICE}/storageAccountCredentials/{name}`, operationId: "StorageAccountCredentials_Get" },
  { method: "PUT", path: `${DEVICE}/storageAccountCredentials/{name}`, operationId: "StorageAccountCredentials_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/triggers`, operationId: "Triggers_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/triggers/{name}`, operationId: "Triggers_Delete" },
  { method: "GET", path: `${DEVICE}/triggers/{name}`, operationId: "Triggers_Get" },
  { method: "PUT", path: `${DEVICE}/triggers/{name}`, operationId: "Triggers_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/updateSummary/default`, operationId: "Devices_GetUpdateSummary" },
  { method: "POST", path: `${DEVICE}/uploadCertificate`, operationId: "Devices_UploadCertificate" },
  { method: "GET", path: `${DEVICE}/users`, operationId: "Users_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/users/{name}`, operationId: "Users_Delete" },
  { method: "GET", path: `${DEVICE}/users/{name}`, operationId: "Users_Get" },
  { method: "PUT", path: `${DEVICE}/users/{name}`, operationId: "Users_CreateOrUpdate" },
];
