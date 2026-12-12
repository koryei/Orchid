---
name: apisguru-apis-azure-com-security-pricings-2017-08-01-previ-39bc4
description: Call the Security Center API (version 2017-08-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-pricings-2017-08-01-preview-swagger. Use when a task mentions Security Center or operations such as PricingsList, PricingsGetSubscriptionPricing, PricingsUpdateSubscriptionPricing.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-pricings-2017-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-pricings-2017-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `PricingsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings`: Security pricing configurations in the subscription
- `PricingsGetSubscriptionPricing` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the subscriptionSecurity pricing configuration in the subscription
- `PricingsUpdateSubscriptionPricing` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the subscription
- `PricingsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings`: Security pricing configurations in the resource group
- `PricingsGetResourceGroupPricing` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the resource group
- `PricingsCreateOrUpdateResourceGroupPricing` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`: Security pricing configuration in the resource group

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-pricings-2017-08-01-preview-swagger/`.
