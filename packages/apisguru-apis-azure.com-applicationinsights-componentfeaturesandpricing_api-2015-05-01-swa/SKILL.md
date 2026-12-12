---
name: apisguru-apis-azure-com-applicationinsights-componentfeatu-82739
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricingapi-2015-05-01-swa. Use when a task mentions ApplicationInsightsManagementClient or operations such as ComponentCurrentBillingFeaturesGet, ComponentCurrentBillingFeaturesUpdate, ComponentFeatureCapabilitiesGet.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2015-05-01-swa/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2015-05-01-swa/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ComponentCurrentBillingFeaturesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/currentbillingfeatures`: Returns current billing features for an Application Insights component.
- `ComponentCurrentBillingFeaturesUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/currentbillingfeatures`: Update current billing features for an Application Insights component.
- `ComponentFeatureCapabilitiesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/featurecapabilities`: Returns feature capabilities of the application insights component.
- `ComponentAvailableFeaturesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/getavailablebillingfeatures`: Returns all available features of the application insights component.
- `ComponentQuotaStatusGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/quotastatus`: Returns daily data volume cap (quota) status for an Application Insights component.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2015-05-01-swa/`.
