---
name: apisguru-apis-vtex-local-intelligent-search-api-0-1-12-openapi
description: Call the Intelligent Search API API (version 0.1.12, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-intelligent-search-api-0.1.12-openapi. Use when a task mentions Intelligent Search API or operations such as GET /autocompletesuggestions, GET /banners/{facets}, GET /correctionsearch.
---

# Intelligent Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Intelligent Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-intelligent-search-api-0.1.12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-intelligent-search-api-0.1.12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `GET /autocomplete_suggestions`: Get list of suggested terms and attributes similar to the search term
- `GET /banners/{facets}`: Get list of banners registered for query
- `GET /correction_search`: Get attempt of correction of a misspelled term
- `GET /facets/{facets}`: Get list of the possible facets for a given query
- `GET /product_search/{facets}`: Get list of products for a query
- `GET /search_suggestions`: Get list of suggested terms similar to the search term
- `GET /top_searches`: Get list of the 10 most searched terms

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-intelligent-search-api-0.1.12-openapi/`.
