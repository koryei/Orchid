---
name: apisguru-apis-azure-com-azurestack-product-2017-06-01-swagger
description: Call the AzureStack Azure Bridge Client API (version 2017-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azurestack-product-2017-06-01-swagger. Use when a task mentions AzureStack Azure Bridge Client or operations such as ProductsList, ProductsGetProducts, ProductsGet.
---

# AzureStack Azure Bridge Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureStack Azure Bridge Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azurestack-product-2017-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azurestack-product-2017-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ProductsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products`: Returns a list of products.
- `ProductsGetProducts` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products/_all/GetProducts`: Returns a list of products.
- `ProductsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products/{productName}`: Returns the specified product.
- `ProductsGetProduct` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products/{productName}/GetProduct`: Returns the specified product.
- `ProductsListDetails` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products/{productName}/listDetails`: Returns the extended properties of a product.
- `ProductsUploadLog` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/products/{productName}/uploadProductLog`: Returns the specified product.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azurestack-product-2017-06-01-swagger/`.
