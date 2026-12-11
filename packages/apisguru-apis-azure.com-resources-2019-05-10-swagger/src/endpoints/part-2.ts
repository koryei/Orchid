import type { EndpointRow } from "./part-1";

/** Resource-group, resource, tag and by-id scoped operations (part 2 of 2). */
export const ENDPOINT_ROWS_PART_2: readonly EndpointRow[] = [
  ["DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_Get"],
  ["HEAD", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_CheckExistence"],
  ["PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", "ResourceGroups_CreateOrUpdate"],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
    "DeploymentOperations_List",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
    "DeploymentOperations_Get",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate",
    "ResourceGroups_ExportTemplate",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
    "Deployments_ListByResourceGroup",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_Delete",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_Get",
  ],
  [
    "HEAD",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CheckExistence",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CreateOrUpdate",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
    "Deployments_Cancel",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
    "Deployments_ExportTemplate",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    "Deployments_Validate",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_Delete",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_Get",
  ],
  [
    "HEAD",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_CheckExistence",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_Update",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_CreateOrUpdate",
  ],
  ["GET", "/subscriptions/{subscriptionId}/resources", "Resources_List"],
  ["GET", "/subscriptions/{subscriptionId}/tagNames", "Tags_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_Delete"],
  ["PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_CreateOrUpdate"],
  ["DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", "Tags_DeleteValue"],
  ["PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", "Tags_CreateOrUpdateValue"],
  ["DELETE", "/{resourceId}", "Resources_DeleteById"],
  ["GET", "/{resourceId}", "Resources_GetById"],
  ["HEAD", "/{resourceId}", "Resources_CheckExistenceById"],
  ["PATCH", "/{resourceId}", "Resources_UpdateById"],
  ["PUT", "/{resourceId}", "Resources_CreateOrUpdateById"],
];
