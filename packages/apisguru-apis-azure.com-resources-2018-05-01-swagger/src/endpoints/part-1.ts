import type { Row } from "./types";

/** Deployments at subscription scope. */
export const PART_1: readonly Row[] = [
  ["POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash"],
  ["GET", "/providers/Microsoft.Resources/operations", "Operations_List"],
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
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register",
    "Providers_Register",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister",
    "Providers_Unregister",
  ],
];
