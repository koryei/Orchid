---
name: apisguru-apis-onsched-com-utility-v1-openapi
description: Call the OnSched API Utility API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-onsched.com-utility-v1-openapi. Use when a task mentions OnSched API Utility or operations such as GET /utility/v1/health/heartbeat, GET /utility/v1/health/threadinfo.
---

# OnSched API Utility

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OnSched API Utility API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-onsched.com-utility-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-onsched.com-utility-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox-api.onsched.com/`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (2)

- `GET /utility/v1/health/heartbeat`
- `GET /utility/v1/health/threadinfo`

## Verify

Run `bun test` inside `packages/apisguru-apis-onsched.com-utility-v1-openapi/`.
