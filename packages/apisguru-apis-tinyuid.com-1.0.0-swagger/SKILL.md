---
name: apisguru-apis-tinyuid-com-1-0-0-swagger
description: Call the TinyUID.com API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tinyuid.com-1.0.0-swagger. Use when a task mentions TinyUID.com or operations such as POST /v1/shorten.
---

# TinyUID.com

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TinyUID.com API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tinyuid.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tinyuid.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tinyuid.com/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /v1/shorten`: Create short link

## Verify

Run `bun test` inside `packages/apisguru-apis-tinyuid.com-1.0.0-swagger/`.
