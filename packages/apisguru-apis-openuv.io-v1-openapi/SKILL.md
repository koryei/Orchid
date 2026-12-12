---
name: apisguru-apis-openuv-io-v1-openapi
description: Call the OpenUV - Global Real-Time UV Index Forecast API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openuv.io-v1-openapi. Use when a task mentions OpenUV - Global Real-Time UV Index Forecast API or operations such as GET /forecast, GET /protection, GET /uv.
---

# OpenUV - Global Real-Time UV Index Forecast API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenUV - Global Real-Time UV Index Forecast API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openuv.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openuv.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.openuv.io/api/{version}`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET /forecast`: Get hourly UV Index Forecast by location and date.
- `GET /protection`: Get daily protection time by location, UV Index from and UV Index to with 10 minutes accuracy.
- `GET /uv`: Get real-time UV Index by location.

## Verify

Run `bun test` inside `packages/apisguru-apis-openuv.io-v1-openapi/`.
