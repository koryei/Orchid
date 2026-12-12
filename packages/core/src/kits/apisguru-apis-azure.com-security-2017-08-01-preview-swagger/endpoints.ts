/**
 * Endpoint table of the Azure Security Center OpenAPI document: one compact
 * row per operation, in document order, expanded into `SDK_ENDPOINTS`.
 */
import type { EndpointSpec } from "./types";

/** `METHOD path` plus the OpenAPI `operationId`, in document order. */
export const ENDPOINT_ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings", "AutoProvisioningSettings_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}", "AutoProvisioningSettings_Get"],
  ["PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}", "AutoProvisioningSettings_Create"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings", "Pricings_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}", "Pricings_GetSubscriptionPricing"],
  ["PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}", "Pricings_UpdateSubscriptionPricing"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts", "SecurityContacts_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}", "SecurityContacts_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}", "SecurityContacts_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}", "SecurityContacts_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}", "SecurityContacts_Create"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings", "Settings_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}", "Settings_Get"],
  ["PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}", "Settings_Update"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings", "WorkspaceSettings_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}", "WorkspaceSettings_Delete"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}", "WorkspaceSettings_Get"],
  ["PATCH", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}", "WorkspaceSettings_Update"],
  ["PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}", "WorkspaceSettings_Create"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings", "Pricings_ListByResourceGroup"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}", "Pricings_GetResourceGroupPricing"],
  ["PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}", "Pricings_CreateOrUpdateResourceGroupPricing"],
  ["GET", "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}", "AdvancedThreatProtection_Get"],
  ["PUT", "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}", "AdvancedThreatProtection_Create"],
  ["GET", "/{scope}/providers/Microsoft.Security/compliances", "Compliances_List"],
  ["GET", "/{scope}/providers/Microsoft.Security/compliances/{complianceName}", "Compliances_Get"],
  ["GET", "/{scope}/providers/Microsoft.Security/informationProtectionPolicies", "InformationProtectionPolicies_List"],
  ["GET", "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}", "InformationProtectionPolicies_Get"],
  ["PUT", "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}", "InformationProtectionPolicies_CreateOrUpdate"],
];

/** 100% of the operations defined in the Security Center OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);
