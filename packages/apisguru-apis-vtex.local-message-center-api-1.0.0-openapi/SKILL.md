---
name: apisguru-apis-vtex-local-message-center-api-1-0-0-openapi
description: Call the Message Center API API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-message-center-api-1.0.0-openapi. Use when a task mentions Message Center API or operations such as createDKIM.
---

# Message Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Message Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-message-center-api-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-message-center-api-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (1)

- `createDKIM` — `POST /api/mail-service/pvt/providers/{EmailProvider}/dkim`: Generate DKIM keys

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-message-center-api-1.0.0-openapi/`.
