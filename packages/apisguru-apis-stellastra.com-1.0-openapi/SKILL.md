---
name: apisguru-apis-stellastra-com-1-0-openapi
description: Call the Stellastra API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-stellastra.com-1.0-openapi. Use when a task mentions Stellastra or operations such as POST /post-review.
---

# Stellastra

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Stellastra API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-stellastra.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-stellastra.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://stellastra.com/api/`.
4. Authentication: HTTP Basic (`BasicAuth`).

## Operations (1)

- `POST /post-review`: Posts the user's review to Stellastra

## Verify

Run `bun test` inside `packages/apisguru-apis-stellastra.com-1.0-openapi/`.
