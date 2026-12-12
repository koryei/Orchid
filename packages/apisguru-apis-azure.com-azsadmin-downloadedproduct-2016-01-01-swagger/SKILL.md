---
name: apisguru-apis-azure-com-azsadmin-downloadedproduct-2016-01-a2697
description: Call the AzureBridgeAdminClient API (version 2016-01-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-downloadedproduct-2016-01-01-swagger. Use when a task mentions AzureBridgeAdminClient or operations such as DownloadedProductsList, DownloadedProductsGet, DownloadedProductsCreate.
---

# AzureBridgeAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureBridgeAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-downloadedproduct-2016-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-downloadedproduct-2016-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DownloadedProductsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts`: Get a list of downloaded products.
- `DownloadedProductsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts/{productName}`: Get a downloaded product.
- `DownloadedProductsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts/{productName}`: Creates a downloaded product.
- `DownloadedProductsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts/{productName}`: Delete a downloaded product.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-downloadedproduct-2016-01-01-swagger/`.
