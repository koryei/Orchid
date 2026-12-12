---
name: apisguru-apis-azure-com-resources-features-2015-12-01-swagger
description: Call the FeatureClient API (version 2015-12-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-features-2015-12-01-swagger. Use when a task mentions FeatureClient or operations such as ListOperations, FeaturesListAll, FeaturesList.
---

# FeatureClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FeatureClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-features-2015-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-features-2015-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ListOperations` — `GET /providers/Microsoft.Features/operations`: Lists all of the available Microsoft.Features REST API operations.
- `FeaturesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/features`: Gets all the preview features that are available through AFEC for the subscription.
- `FeaturesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features`: Gets all the preview features in a provider namespace that are available through AFEC for the…
- `FeaturesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}`: Gets the preview feature with the specified name.
- `FeaturesRegister` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}/register`: Registers the preview feature for the subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-features-2015-12-01-swagger/`.
