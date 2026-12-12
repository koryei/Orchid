---
name: apisguru-apis-azure-com-applicationinsights-easubscription-ca0f7
description: Call the ApplicationInsightsManagementClient API (version 2017-10-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-easubscriptionmigrationapi-2017-10-01-swagger. Use when a task mentions ApplicationInsightsManagementClient or operations such as EASubscriptionListMigrationDatePost, EASubscriptionMigrateToNewPricingModelPost, EASubscriptionRollbackToLegacyPricingModelPost.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-easubscriptionmigration_api-2017-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-easubscriptionmigration_api-2017-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `EASubscriptionListMigrationDatePost` — `POST /subscriptions/{subscriptionId}/providers/microsoft.insights/listMigrationdate`: list date to migrate to new pricing model.
- `EASubscriptionMigrateToNewPricingModelPost` — `POST /subscriptions/{subscriptionId}/providers/microsoft.insights/migrateToNewPricingModel`: Enterprise Agreement Customer opted to use new pricing model.
- `EASubscriptionRollbackToLegacyPricingModelPost` — `POST /subscriptions/{subscriptionId}/providers/microsoft.insights/rollbackToLegacyPricingModel`: Enterprise Agreement Customer roll back to use legacy pricing model.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-easubscriptionmigration_api-2017-10-01-swagger/`.
