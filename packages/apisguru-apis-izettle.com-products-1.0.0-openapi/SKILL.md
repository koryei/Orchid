---
name: apisguru-apis-izettle-com-products-1-0-0-openapi
description: Call the Product Library API API (version 1.0.0, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-izettle.com-products-1.0.0-openapi. Use when a task mentions Product Library API or operations such as getProductTypes, createCategories, deleteCategory.
---

# Product Library API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Product Library API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-izettle.com-products-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-izettle.com-products-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://products.izettle.com`.
4. Authentication: OAuth 2.0 (`ZettleOauth`).

## Operations (25 of 32 shown)

- `getProductTypes` — `GET /organizations/{organizationUuid}/categories/v2`: Retrieve all categories
- `createCategories` — `POST /organizations/{organizationUuid}/categories/v2`: Create a new category
- `deleteCategory` — `DELETE /organizations/{organizationUuid}/categories/v2/{categoryUuid}`: Delete a category
- `renameCategory` — `PATCH /organizations/{organizationUuid}/categories/v2/{categoryUuid}`: Rename a category
- `getAllDiscounts` — `GET /organizations/{organizationUuid}/discounts`: Retrieve all discounts
- `createDiscount` — `POST /organizations/{organizationUuid}/discounts`: Create a discount
- `getDiscount` — `GET /organizations/{organizationUuid}/discounts/{discountUuid}`: Retrieve a single discount
- `updateDiscount` — `PUT /organizations/{organizationUuid}/discounts/{discountUuid}`: Update a single discount
- `deleteDiscount` — `DELETE /organizations/{organizationUuid}/discounts/{discountUuid}`: Delete a single discount
- `getAllImageUrls` — `GET /organizations/{organizationUuid}/images`: Retrieve all library item images
- `getLatestImportStatus` — `GET /organizations/{organizationUuid}/import/status`: Get status for latest import
- `getStatusByUuid` — `GET /organizations/{organizationUuid}/import/status/{importUuid}`: Get status for an import
- `importLibraryV2` — `POST /organizations/{organizationUuid}/import/v2`: Import library items
- `getLibrary` — `GET /organizations/{organizationUuid}/library`: Retrieve the entire library
- `getAllProductsInPos` — `GET /organizations/{organizationUuid}/products`: Retrieve all products visible in POS
- `createProduct` — `POST /organizations/{organizationUuid}/products`: Create a new product
- `deleteProducts` — `DELETE /organizations/{organizationUuid}/products`: Delete a list of products
- `createProductSlug` — `POST /organizations/{organizationUuid}/products/online/slug`: Create a product identifier
- `getAllOptions` — `GET /organizations/{organizationUuid}/products/options`: Retrieve an aggregate of active Options in the library
- `getAllProductsV2` — `GET /organizations/{organizationUuid}/products/v2`: Retrieve all products visible in POS – v2
- `countAllProducts` — `GET /organizations/{organizationUuid}/products/v2/count`: Retrieve the count of existing products
- `updateProduct` — `PUT /organizations/{organizationUuid}/products/v2/{productUuid}`: Update a single product
- `getProduct` — `GET /organizations/{organizationUuid}/products/{productUuid}`: Retrieve a single product
- `deleteProduct` — `DELETE /organizations/{organizationUuid}/products/{productUuid}`: Delete a single product
- `getTaxRates` — `GET /v1/taxes`: Get all available tax rates

## Verify

Run `bun test` inside `packages/apisguru-apis-izettle.com-products-1.0.0-openapi/`.
