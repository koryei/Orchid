---
name: apisguru-apis-azure-com-addons-addons-swagger-2018-03-01-swagger
description: Call the Azure Addons Resource Provider API (version 2018-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-addons-addons-swagger-2018-03-01-swagger. Use when a task mentions Azure Addons Resource Provider or operations such as OperationsList, SupportPlanTypesListInfo, SupportPlanTypesGet.
---

# Azure Addons Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Addons Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-addons-addons-swagger-2018-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-addons-addons-swagger-2018-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `OperationsList` — `GET /providers/Microsoft.Addons/operations`: Lists all of the available Addons RP operations.
- `SupportPlanTypesListInfo` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/canonical/listSupportPlanInfo`: Returns the canonical support plan information for all types for the subscription.
- `SupportPlanTypesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}`: Returns whether or not the canonical support plan of type {type} is enabled for the subscription.
- `SupportPlanTypesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}`: Creates or updates the Canonical support plan of type {type} for the subscription.
- `SupportPlanTypesDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}`: Cancels the Canonical support plan of type {type} for the subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-addons-addons-swagger-2018-03-01-swagger/`.
