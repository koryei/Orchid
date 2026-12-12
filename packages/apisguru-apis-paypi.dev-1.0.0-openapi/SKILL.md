---
name: apisguru-apis-paypi-dev-1-0-0-openapi
description: Call the EmailVerify API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-paypi.dev-1.0.0-openapi. Use when a task mentions EmailVerify or operations such as POST /checkCode, POST /sendCode.
---

# EmailVerify

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EmailVerify API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-paypi.dev-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-paypi.dev-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ev.apis.paypi.dev`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (2)

- `POST /checkCode`: Check verification code
- `POST /sendCode`: Send verification code

## Verify

Run `bun test` inside `packages/apisguru-apis-paypi.dev-1.0.0-openapi/`.
