---
name: apisguru-apis-1forge-com-0-0-1-swagger
description: Call the 1Forge Finance APIs API (version 0.0.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-1forge.com-0.0.1-swagger. Use when a task mentions 1Forge Finance APIs or operations such as GET /quotes, GET /symbols.
---

# 1Forge Finance APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the 1Forge Finance APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-1forge.com-0.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-1forge.com-0.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://1forge.com/forex-quotes`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /quotes`: Get quotes for all symbols
- `GET /symbols`: Get a list of symbols for which we provide real-time quotes

## Verify

Run `bun test` inside `packages/apisguru-apis-1forge.com-0.0.1-swagger/`.
