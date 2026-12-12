---
name: apisguru-apis-bintable-com-1-0-0-oas3-openapi
description: Call the BIN Lookup API API (version 1.0.0-oas3, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bintable.com-1.0.0-oas3-openapi. Use when a task mentions BIN Lookup API or operations such as balanceLookup, binLookup.
---

# BIN Lookup API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BIN Lookup API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bintable.com-1.0.0-oas3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bintable.com-1.0.0-oas3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.bintable.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `balanceLookup` — `GET /balance`: Check Balance
- `binLookup` — `GET /{bin}`: Lookup for bin

## Verify

Run `bun test` inside `packages/apisguru-apis-bintable.com-1.0.0-oas3-openapi/`.
