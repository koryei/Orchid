---
name: apisguru-apis-truanon-com-1-0-0-openapi
description: Call the TruAnon Private API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-truanon.com-1.0.0-openapi. Use when a task mentions TruAnon Private API or operations such as getProfile, getToken.
---

# TruAnon Private API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TruAnon Private API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-truanon.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-truanon.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://staging.truanon.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getProfile` — `GET /api/get_profile`: Get Profile
- `getToken` — `GET /api/request_token`: Get Token

## Verify

Run `bun test` inside `packages/apisguru-apis-truanon.com-1.0.0-openapi/`.
