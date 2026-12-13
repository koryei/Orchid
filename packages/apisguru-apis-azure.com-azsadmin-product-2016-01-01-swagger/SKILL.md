---
name: apisguru-apis-azure-com-azsadmin-product-2016-01-01-swagger
description: Call the AzureBridgeAdminClient API (version 2016-01-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-product-2016-01-01-swagger. Use when a task mentions AzureBridgeAdminClient or operations such as ProductsList, ProductsGet, ProductsDownload.
---

# AzureBridgeAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureBridgeAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-product-2016-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-product-2016-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ProductsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/products`: Return product name.
- `ProductsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/products/{productName}`: Return product name.
- `ProductsDownload` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/products/{productName}/download`: Downloads a product from azure marketplace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-product-2016-01-01-swagger/`.
