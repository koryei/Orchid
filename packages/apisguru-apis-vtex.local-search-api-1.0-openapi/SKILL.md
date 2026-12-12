---
name: apisguru-apis-vtex-local-search-api-1-0-openapi
description: Call the Legacy Search API API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-search-api-1.0-openapi. Use when a task mentions Legacy Search API or operations such as GET /api/catalogsystem/pub/facets/category/{categoryId}, Facetscategory, ProductSearchAccessories.
---

# Legacy Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Legacy Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-search-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-search-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (15)

- `GET /api/catalog_system/pub/facets/category/{categoryId}`: Get Category Facets
- `Facetscategory` — `GET /api/catalog_system/pub/facets/search/{term}`: Search by Store Facets
- `ProductSearchAccessories` — `GET /api/catalog_system/pub/products/crossselling/accessories/{productId}`: Get Product Search of Accessories
- `ProductSearchShowTogether` — `GET /api/catalog_system/pub/products/crossselling/showtogether/{productId}`: Get Product Search of Show Together
- `ProductSearchSimilars` — `GET /api/catalog_system/pub/products/crossselling/similars/{productId}`: Get Product Search of Similars
- `ProductSearchSuggestions` — `GET /api/catalog_system/pub/products/crossselling/suggestions/{productId}`: Get Product Search of Suggestions
- `ProductSearchWhoBoughtAlsoBought` — `GET /api/catalog_system/pub/products/crossselling/whoboughtalsobought/{productId}`: Get Product Search of Who Bought Also Bought
- `ProductSearchWhoSawAlsoBought` — `GET /api/catalog_system/pub/products/crossselling/whosawalsobought/{productId}`: Get Product Search of Who Saw Also Bought
- `ProductSearchWhoSawAlsoSaw` — `GET /api/catalog_system/pub/products/crossselling/whosawalsosaw/{productId}`: Get Product Search of Who Saw Also Saw
- `GET /api/catalog_system/pub/products/offers/{productId}`: Search Product offers
- `GET /api/catalog_system/pub/products/offers/{productId}/sku/{skuId}`: Search SKU offers
- `ProductSearchFilteredandOrdered` — `GET /api/catalog_system/pub/products/search`: Search for Products with Filter, Order and Pagination
- `Searchbyproducturl` — `GET /api/catalog_system/pub/products/search/{product-text-link}/p`: Search Product by Product URL
- `ProductSearch` — `GET /api/catalog_system/pub/products/search/{search}`: Search for Products
- `AutoComplete` — `GET /buscaautocomplete`: Product Search Autocomplete

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-search-api-1.0-openapi/`.
