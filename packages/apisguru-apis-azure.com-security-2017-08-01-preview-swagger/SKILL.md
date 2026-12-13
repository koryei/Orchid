---
name: apisguru-apis-azure-com-security-2017-08-01-preview-swagger
description: Call the Security Center API (version 2017-08-01-preview, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-2017-08-01-preview-swagger. Use when a task mentions Security Center or operations such as AutoProvisioningSettingsList, AutoProvisioningSettingsGet, AutoProvisioningSettingsCreate.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 29 shown)

- `AutoProvisioningSettingsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings`: Exposes the auto provisioning settings of the subscriptions
- `AutoProvisioningSettingsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}`: Details of a specific setting
- `AutoProvisioningSettingsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}`: Details of a specific setting
- `PricingsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings`: Security pricing configurations in the subscription
- `PricingsGetSubscriptionPricing` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the subscriptionSecurity pricing configuration in the subscription
- `PricingsUpdateSubscriptionPricing` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the subscription
- `SecurityContactsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts`: Security contact configurations for the subscription
- `SecurityContactsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`: Security contact configurations for the subscription
- `SecurityContactsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`: Security contact configurations for the subscription
- `SecurityContactsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`: Security contact configurations for the subscription
- `SecurityContactsUpdate` — `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`: Security contact configurations for the subscription
- `SettingsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings`: Settings about different configurations in security center
- `SettingsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}`: Settings of different configurations in security center
- `SettingsUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}`: updating settings about different configurations in security center
- `WorkspaceSettingsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings`: Settings about where we should store your security data and logs.
- `WorkspaceSettingsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: Settings about where we should store your security data and logs.
- `WorkspaceSettingsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: creating settings about where we should store your security data and logs
- `WorkspaceSettingsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: Deletes the custom workspace settings for this subscription.
- `WorkspaceSettingsUpdate` — `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`: Settings about where we should store your security data and logs
- `PricingsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings`: Security pricing configurations in the resource group
- `PricingsGetResourceGroupPricing` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the resource group
- `PricingsCreateOrUpdateResourceGroupPricing` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the resource group
- `AdvancedThreatProtectionGet` — `GET /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`: Gets the Advanced Threat Protection settings for the specified resource.
- `AdvancedThreatProtectionCreate` — `PUT /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`: Creates or updates the Advanced Threat Protection settings on a specified resource.
- `CompliancesList` — `GET /{scope}/providers/Microsoft.Security/compliances`: The Compliance scores of the specific management group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/`.
