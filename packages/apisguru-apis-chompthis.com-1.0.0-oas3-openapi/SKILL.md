---
name: apisguru-apis-chompthis-com-1-0-0-oas3-openapi
description: Call the Chomp Food Database API Documentation API (version 1.0.0-oas3, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-chompthis.com-1.0.0-oas3-openapi. Use when a task mentions Chomp Food Database API Documentation or operations such as GET /food/branded/barcode.php, GET /food/branded/name.php, GET /food/branded/search.php.
---

# Chomp Food Database API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chomp Food Database API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-chompthis.com-1.0.0-oas3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-chompthis.com-1.0.0-oas3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://chompthis.com/api/v2`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (4)

- `GET /food/branded/barcode.php`: Get a branded food item using a barcode
- `GET /food/branded/name.php`: Get a branded food item by name
- `GET /food/branded/search.php`: Get data for branded food items using various search parameters
- `GET /food/ingredient/search.php`: Get raw/generic food ingredient item(s)

## Verify

Run `bun test` inside `packages/apisguru-apis-chompthis.com-1.0.0-oas3-openapi/`.
