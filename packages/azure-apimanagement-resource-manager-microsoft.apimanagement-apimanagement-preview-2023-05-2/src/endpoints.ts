/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document
 * (`specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-2.json`).
 */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUP = `${SERVICE}/groups/{groupId}`;
const GROUP_USER = `${GROUP}/users/{userId}`;

/** Every `(METHOD, path)` pair of the Azure API Management Groups API. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: `${SERVICE}/groups`, operationId: "Group_ListByService" },
  { method: "HEAD", path: GROUP, operationId: "Group_GetEntityTag" },
  { method: "GET", path: GROUP, operationId: "Group_Get" },
  { method: "PUT", path: GROUP, operationId: "Group_CreateOrUpdate" },
  { method: "PATCH", path: GROUP, operationId: "Group_Update" },
  { method: "DELETE", path: GROUP, operationId: "Group_Delete" },
  { method: "GET", path: `${GROUP}/users`, operationId: "GroupUser_List" },
  { method: "HEAD", path: GROUP_USER, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER, operationId: "GroupUser_Create" },
  { method: "DELETE", path: GROUP_USER, operationId: "GroupUser_Delete" },
];

/** Lookup of endpoint metadata by `METHOD path` key. */
export const SDK_ENDPOINTS_BY_KEY: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);
