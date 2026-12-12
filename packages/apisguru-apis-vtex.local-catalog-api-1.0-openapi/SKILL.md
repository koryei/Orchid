---
name: apisguru-apis-vtex-local-catalog-api-1-0-openapi
description: Call the Catalog API API (version 1.0, 162 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-catalog-api-1.0-openapi. Use when a task mentions Catalog API or operations such as GetGiftList, ReviewRateProduct, POST /api/catalog/pvt/attachment.
---

# Catalog API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Catalog API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-catalog-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-catalog-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 162 shown)

- `GetGiftList` — `GET /api/addon/pvt/giftlist/get/{listId}`: Get Gift List
- `ReviewRateProduct` — `GET /api/addon/pvt/review/GetProductRate/{productId}`: Get Product Review Rate by Product ID
- `POST /api/catalog/pvt/attachment`: Create attachment
- `GET /api/catalog/pvt/attachment/{attachmentid}`: Get attachment
- `PUT /api/catalog/pvt/attachment/{attachmentid}`: Update attachment
- `DELETE /api/catalog/pvt/attachment/{attachmentid}`: Delete attachment
- `GET /api/catalog/pvt/attachments`: Get all attachments
- `POST /api/catalog/pvt/brand`: Create Brand
- `GET /api/catalog/pvt/brand/{brandId}`: Get Brand and context
- `PUT /api/catalog/pvt/brand/{brandId}`: Update Brand
- `DELETE /api/catalog/pvt/brand/{brandId}`: Delete Brand
- `POST /api/catalog/pvt/category`: Create Category
- `GET /api/catalog/pvt/category/{categoryId}`: Get Category by ID
- `PUT /api/catalog/pvt/category/{categoryId}`: Update Category
- `POST /api/catalog/pvt/collection`: Create Collection
- `POST-CreateCollection` — `POST /api/catalog/pvt/collection/`: Create Collection
- `GET-AllInactiveCollections` — `GET /api/catalog/pvt/collection/inactive`: Get All Inactive Collections
- `GET-Importfileexample` — `GET /api/catalog/pvt/collection/stockkeepingunit/importfileexample`: Import Collection file example
- `GET /api/catalog/pvt/collection/{collectionId}`: Get Collection
- `PUT /api/catalog/pvt/collection/{collectionId}`: Update Collection
- `DELETE /api/catalog/pvt/collection/{collectionId}`: Delete Collection
- `POST /api/catalog/pvt/collection/{collectionId}/position`: Reposition SKU on the Subcollection
- `GET-Productsfromacollection` — `GET /api/catalog/pvt/collection/{collectionId}/products`: Get products from a collection
- `POST-Removeproductsbyimportfile` — `POST /api/catalog/pvt/collection/{collectionId}/stockkeepingunit/importexclude`: Remove products from Collection by imported file
- `POST-Addproductsbyimportfile` — `POST /api/catalog/pvt/collection/{collectionId}/stockkeepingunit/importinsert`: Add products to Collection by imported file

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-catalog-api-1.0-openapi/`.
