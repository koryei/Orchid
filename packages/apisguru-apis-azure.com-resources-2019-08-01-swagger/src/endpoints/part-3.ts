/**
 * Endpoint table, part 3 of 3: generic resources, tags, resource-id scope and
 * arbitrary-scope deployments.
 */
export const PART_3 = [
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
  ["GET", "/{scope}/providers/Microsoft.Resources/deployments/", "Deployments_ListAtScope"],
  ["DELETE", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_DeleteAtScope"],
  ["GET", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_GetAtScope"],
  ["HEAD", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_CheckExistenceAtScope"],
  ["PUT", "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_CreateOrUpdateAtScope"],
  [
    "POST",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
    "Deployments_CancelAtScope",
  ],
  [
    "POST",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
    "Deployments_ExportTemplateAtScope",
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "DeploymentOperations_ListAtScope",
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
    "DeploymentOperations_GetAtScope",
  ],
  [
    "POST",
    "/{scope}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    "Deployments_ValidateAtScope",
  ],
] as const;
