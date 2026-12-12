---
name: apisguru-apis-vtex-local-sku-bindings-api-1-0-openapi
description: Call the SKU Bindings API API (version 1.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-sku-bindings-api-1.0-openapi. Use when a task mentions SKU Bindings API or operations such as GetbySkuId, ActivateSKUBinding, Getpagedadmin.
---

# SKU Bindings API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SKU Bindings API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-sku-bindings-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-sku-bindings-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (12)

- `GetbySkuId` — `GET /catalog/pvt/skusellers/{skuId}`: Get SKU Bindings by SKU ID
- `ActivateSKUBinding` — `POST /sku-binding/pvt/skuseller/activate/{sellerId}/{skuSellerId}`: Activate SKU Binding
- `Getpagedadmin` — `GET /sku-binding/pvt/skuseller/admin`: Get SKU Bindings information
- `POST /sku-binding/pvt/skuseller/changenotification/{sellerId}/{sellerSkuId}`: Change Notification with Seller ID and Seller SKU ID
- `ChangeNotification` — `POST /sku-binding/pvt/skuseller/changenotification/{skuId}`: Change Notification with SKU ID
- `DeactivateSKUBinding` — `POST /sku-binding/pvt/skuseller/inactivate/{sellerId}/{skuSellerId}`: Deactivate SKU Binding
- `InsertSKUBinding` — `POST /sku-binding/pvt/skuseller/insertion`: Insert SKU Binding
- `GetallbySellerId` — `GET /sku-binding/pvt/skuseller/list/bysellerId/{sellerId}`: Get all SKU Bindings by Seller ID
- `GetpagedbySellerId` — `GET /sku-binding/pvt/skuseller/paged/sellerid/{sellerId}`: Get paged SKU Bindings by Seller ID
- `DeleteSKUsellerassociation` — `POST /sku-binding/pvt/skuseller/remove/{sellerId}/{sellerSkuId}`: Remove a seller's SKU Binding
- `GetSKUseller` — `GET /sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}`: Get details of a seller's SKU
- `Bindtoanothersku` — `PUT /sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}`: Bind a seller's SKU to another SKU

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-sku-bindings-api-1.0-openapi/`.
