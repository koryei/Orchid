---
name: apisguru-apis-amadeus-com-amadeus-hotel-name-autocomplete-f0e9e
description: Call the Hotel Name Autocomplete API (version 1.0.3, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-hotel-name-autocomplete-1.0.3-swagger. Use when a task mentions Hotel Name Autocomplete or operations such as gethotels.
---

# Hotel Name Autocomplete

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hotel Name Autocomplete API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-hotel-name-autocomplete-1.0.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-hotel-name-autocomplete-1.0.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `gethotels` — `GET /reference-data/locations/hotel`: Returns a list of hotels matching a given keyword.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-hotel-name-autocomplete-1.0.3-swagger/`.
