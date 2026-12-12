---
name: apisguru-apis-azure-com-applicationinsights-componentfeatu-2f079
description: Call the ApplicationInsightsManagementClient API (version 2017-10-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricingapi-2017-10-01-swa. Use when a task mentions ApplicationInsightsManagementClient or operations such as ComponentCurrentPricingPlanGet, ComponentCurrentPricingPlanCreateAndUpdate, ComponentCurrentPricingPlanUpdate.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2017-10-01-swa/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2017-10-01-swa/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ComponentCurrentPricingPlanGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/pricingPlans/current`: Returns the current pricing plan setting for an Application Insights component.
- `ComponentCurrentPricingPlanCreateAndUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/pricingPlans/current`: Replace current pricing plan for an Application Insights component.
- `ComponentCurrentPricingPlanUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/pricingPlans/current`: Update current pricing plan for an Application Insights component.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2017-10-01-swa/`.
