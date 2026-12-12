---
name: apisguru-apis-adyen-com-binlookupservice-53-openapi
description: Call the Adyen BinLookup API API (version 53, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-binlookupservice-53-openapi. Use when a task mentions Adyen BinLookup API or operations such as post-get3dsAvailability, post-getCostEstimate.
---

# Adyen BinLookup API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen BinLookup API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-binlookupservice-53-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-binlookupservice-53-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/BinLookup/v53`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (2)

- `post-get3dsAvailability` — `POST /get3dsAvailability`: Check if 3D Secure is available
- `post-getCostEstimate` — `POST /getCostEstimate`: Get a fees cost estimate

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-binlookupservice-53-openapi/`.
