/**
 * Human-readable descriptions of the Security Center MCP tools, keyed by
 * OpenAPI operation id. Kept apart from the tool assembly so the catalogue
 * stays readable.
 */
export const TOOL_DESCRIPTIONS: Readonly<Record<string, string>> = {
  AutoProvisioningSettings_List: "Exposes the auto provisioning settings of the subscription.",
  AutoProvisioningSettings_Get: "Details of a specific auto provisioning setting.",
  AutoProvisioningSettings_Create: "Creates or updates an auto provisioning setting for the subscription.",
  Pricings_List: "Security pricing configurations in the subscription.",
  Pricings_GetSubscriptionPricing: "Security pricing configuration in the subscription.",
  Pricings_UpdateSubscriptionPricing: "Updates the security pricing configuration in the subscription.",
  SecurityContacts_List: "Security contact configurations for the subscription.",
  SecurityContacts_Delete: "Deletes a security contact configuration for the subscription.",
  SecurityContacts_Get: "Gets a security contact configuration for the subscription.",
  SecurityContacts_Update: "Updates a security contact configuration for the subscription.",
  SecurityContacts_Create: "Creates a security contact configuration for the subscription.",
  Settings_List: "Settings about different configurations in Security Center.",
  Settings_Get: "Gets one configuration setting in Security Center.",
  Settings_Update: "Updates one configuration setting in Security Center.",
  WorkspaceSettings_List: "Settings about where security data and logs are stored.",
  WorkspaceSettings_Delete:
    "Deletes the custom workspace settings for this subscription; new VMs report to the default workspace.",
  WorkspaceSettings_Get: "Gets one workspace setting for the subscription.",
  WorkspaceSettings_Update: "Updates the workspace setting used to store security data and logs.",
  WorkspaceSettings_Create: "Creates the workspace setting used to store security data and logs.",
  Pricings_ListByResourceGroup: "Security pricing configurations in the resource group.",
  Pricings_GetResourceGroupPricing: "Security pricing configuration in the resource group.",
  Pricings_CreateOrUpdateResourceGroupPricing:
    "Creates or updates the security pricing configuration in the resource group.",
  AdvancedThreatProtection_Get: "Gets the Advanced Threat Protection settings for the specified resource.",
  AdvancedThreatProtection_Create:
    "Creates or updates the Advanced Threat Protection settings on a specified resource.",
  Compliances_List: "The compliance scores of the specific scope.",
  Compliances_Get: "Details of a specific compliance record.",
  InformationProtectionPolicies_List: "Information protection policies of a specific scope.",
  InformationProtectionPolicies_Get: "Details of one information protection policy.",
  InformationProtectionPolicies_CreateOrUpdate: "Creates or updates an information protection policy.",
};
