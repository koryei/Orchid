---
name: apisguru-apis-extpose-com-1-0-0-openapi
description: Call the Extpose API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-extpose.com-1.0.0-openapi. Use when a task mentions Extpose or operations such as getUserExtensions.
---

# Extpose

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Extpose API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-extpose.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-extpose.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://extpose.com/api/v1`.
4. Authentication: API key (`apikey`).

## Operations (1)

- `getUserExtensions` — `GET /user-extensions`: Get User Extensions

## Verify

Run `bun test` inside `packages/apisguru-apis-extpose.com-1.0.0-openapi/`.
