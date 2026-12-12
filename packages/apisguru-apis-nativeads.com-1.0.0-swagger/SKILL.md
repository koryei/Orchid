---
name: apisguru-apis-nativeads-com-1-0-0-swagger
description: Call the Native Ads Publisher API API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nativeads.com-1.0.0-swagger. Use when a task mentions Native Ads Publisher API or operations such as POST /auth/default/login, GET /publisher/reports/daily, GET /publisher/reports/website.
---

# Native Ads Publisher API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Native Ads Publisher API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nativeads.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nativeads.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nativeads.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `POST /auth/default/login`: Returns Native Ads Publisher API token
- `GET /publisher/reports/daily`: Returns publisher statistics split by date
- `GET /publisher/reports/website`: Returns publisher statistics split by website
- `GET /publisher/reports/widget`: Returns publisher statistics split by widget

## Verify

Run `bun test` inside `packages/apisguru-apis-nativeads.com-1.0.0-swagger/`.
