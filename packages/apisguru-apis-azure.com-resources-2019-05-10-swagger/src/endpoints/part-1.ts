/**
 * One OpenAPI operation as a compact table row:
 * `[HTTP method, path template, operationId]`.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Tenant, management-group and subscription scoped operations (part 1 of 2). */
export const ENDPOINT_ROWS_PART_1: readonly EndpointRow[] = [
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
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
    "Deployments_CancelAtSubscriptionScope",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
    "Deployments_ExportTemplateAtSubscriptionScope",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
    "DeploymentOperations_ListAtSubscriptionScope",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
    "DeploymentOperations_GetAtSubscriptionScope",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    "Deployments_ValidateAtSubscriptionScope",
  ],
  ["GET", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", "Providers_Get"],
  ["POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", "Providers_Register"],
  ["POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", "Providers_Unregister"],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
    "Resources_ListByResourceGroup",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
    "Resources_MoveResources",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources",
    "Resources_ValidateMoveResources",
  ],
  ["GET", "/subscriptions/{subscriptionId}/resourcegroups", "ResourceGroups_List"],
];
