---
name: apisguru-apis-vtex-local-catalog-api-seller-portal-1-0-0-openapi
description: Call the Catalog API - Seller Portal API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-catalog-api-seller-portal-1.0.0-openapi. Use when a task mentions Catalog API - Seller Portal or operations such as ListBrand, PostBrand, GetBrand.
---

# Catalog API - Seller Portal

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Catalog API - Seller Portal API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-catalog-api-seller-portal-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-catalog-api-seller-portal-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (16)

- `ListBrand` — `GET /api/catalog-seller-portal/brands`: Get List of Brands
- `PostBrand` — `POST /api/catalog-seller-portal/brands`: Create Brand
- `GetBrand` — `GET /api/catalog-seller-portal/brands/{brandId}`: Get Brand by ID
- `PutBrand` — `PUT /api/catalog-seller-portal/brands/{brandId}`: Update Brand
- `GetCategoryTree` — `GET /api/catalog-seller-portal/category-tree`: Get Category Tree
- `UpdateCategoryTree` — `PUT /api/catalog-seller-portal/category-tree`: Update Category Tree
- `CreateCategory` — `POST /api/catalog-seller-portal/category-tree/categories`: Create Category
- `Getbyid` — `GET /api/catalog-seller-portal/category-tree/categories/{categoryId}`: Get Category by ID
- `PostProduct` — `POST /api/catalog-seller-portal/products`: Create Product
- `GetProductQuery` — `GET /api/catalog-seller-portal/products/{param}`: Get Product by external ID, SKU ID, SKU external ID or slug
- `GetProduct` — `GET /api/catalog-seller-portal/products/{productId}`: Get Product by ID
- `PutProduct` — `PUT /api/catalog-seller-portal/products/{productId}`: Update Product
- `GetProductDescription` — `GET /api/catalog-seller-portal/products/{productId}/description`: Get Product Description by Product ID
- `PutProductDescription` — `PUT /api/catalog-seller-portal/products/{productId}/description`: Update Product Description by Product ID
- `SearchSKU` — `GET /api/catalog-seller-portal/skus/_search`: Search for SKU
- `ListSKU` — `GET /api/catalog-seller-portal/skus/ids`: Get List of SKUs

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-catalog-api-seller-portal-1.0.0-openapi/`.
