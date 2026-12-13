---
name: apisguru-apis-googleapis-com-cloudbilling-v1beta-openapi
description: Call the Cloud Billing API API (version v1beta, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudbilling-v1beta-openapi. Use when a task mentions Cloud Billing API or operations such as cloudbilling.skuGroups.list, cloudbilling.billingAccounts.estimateCostScenario, cloudbilling.skus.price.get.
---

# Cloud Billing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Billing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudbilling-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudbilling-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudbilling.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `cloudbilling.skuGroups.list` — `GET /v1beta/skuGroups`: Lists all publicly listed SKU groups.
- `cloudbilling.billingAccounts.estimateCostScenario` — `POST /v1beta/{billingAccount}:estimateCostScenario`: Use custom pricing in the estimate, using a CostScenario with a defined billingAccount.
- `cloudbilling.skus.price.get` — `GET /v1beta/{name}`: Gets the latest price for the given SKU.
- `cloudbilling.skus.prices.list` — `GET /v1beta/{parent}/prices`: Lists the latest prices for all SKUs.
- `cloudbilling.billingAccounts.services.list` — `GET /v1beta/{parent}/services`: Lists services visible to a billing account.
- `cloudbilling.billingAccounts.skuGroups.list` — `GET /v1beta/{parent}/skuGroups`: Lists SKU groups visible to a billing account.
- `cloudbilling.skuGroups.skus.list` — `GET /v1beta/{parent}/skus`: Lists all publicly listed SKUs contained by a publicly listed SKU group.
- `cloudbilling.estimateCostScenario` — `POST /v1beta:estimateCostScenario`: Estimate list prices using a CostScenario without a defined billingAccount.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudbilling-v1beta-openapi/`.
