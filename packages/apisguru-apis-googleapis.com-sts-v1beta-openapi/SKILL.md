---
name: apisguru-apis-googleapis-com-sts-v1beta-openapi
description: Call the Security Token Service API API (version v1beta, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-sts-v1beta-openapi. Use when a task mentions Security Token Service API or operations such as sts.token.
---

# Security Token Service API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Token Service API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-sts-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-sts-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sts.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `sts.token` — `POST /v1beta/token`: Exchanges a credential for a Google OAuth 2.0 access token.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-sts-v1beta-openapi/`.
