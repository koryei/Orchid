/**
 * Endpoint table, part 1 of 3: tenant scope, management-group scope and the
 * subscription-scope deployment collection.
 *
 * Every row is `[METHOD, path, operationId]` exactly as declared in the
 * OpenAPI document, in document order.
 */
export const PART_1 = [
  ["GET", "/providers", "Providers_ListAtTenantScope"],
  [
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/",
    "Deployments_ListAtManagementGroupScope",
  ],
  [
    "DELETE",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_DeleteAtManagementGroupScope",
  ],
  [
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_GetAtManagementGroupScope",
  ],
  [
    "HEAD",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CheckExistenceAtManagementGroupScope",
  ],
  [
    "PUT",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CreateOrUpdateAtManagementGroupScope",
  ],
  [
    "POST",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
    "Deployments_CancelAtManagementGroupScope",
  ],
  [
    "POST",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
    "Deployments_ExportTemplateAtManagementGroupScope",
  ],
  [
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "DeploymentOperations_ListAtManagementGroupScope",
  ],
  [
    "GET",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
    "DeploymentOperations_GetAtManagementGroupScope",
  ],
  [
    "POST",
    "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    "Deployments_ValidateAtManagementGroupScope",
  ],
  ["POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash"],
  ["GET", "/providers/Microsoft.Resources/deployments/", "Deployments_ListAtTenantScope"],
  [
    "DELETE",
    "/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_DeleteAtTenantScope",
  ],
  ["GET", "/providers/Microsoft.Resources/deployments/{deploymentName}", "Deployments_GetAtTenantScope"],
  [
    "HEAD",
    "/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CheckExistenceAtTenantScope",
  ],
  [
    "PUT",
    "/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CreateOrUpdateAtTenantScope",
  ],
  [
    "POST",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
    "Deployments_CancelAtTenantScope",
  ],
  [
    "POST",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
    "Deployments_ExportTemplateAtTenantScope",
  ],
  [
    "GET",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "DeploymentOperations_ListAtTenantScope",
  ],
  [
    "GET",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
    "DeploymentOperations_GetAtTenantScope",
  ],
  [
    "POST",
    "/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    "Deployments_ValidateAtTenantScope",
  ],
  ["GET", "/providers/Microsoft.Resources/operations", "Operations_List"],
  ["GET", "/providers/{resourceProviderNamespace}", "Providers_GetAtTenantScope"],
  ["GET", "/subscriptions/{subscriptionId}/providers", "Providers_List"],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/",
    "Deployments_ListAtSubscriptionScope",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_DeleteAtSubscriptionScope",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_GetAtSubscriptionScope",
  ],
  [
    "HEAD",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CheckExistenceAtSubscriptionScope",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
    "Deployments_CreateOrUpdateAtSubscriptionScope",
  ],
] as const;
