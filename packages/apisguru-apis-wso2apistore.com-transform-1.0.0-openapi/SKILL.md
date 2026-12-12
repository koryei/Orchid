---
name: apisguru-apis-wso2apistore-com-transform-1-0-0-openapi
description: Call the Transform API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wso2apistore.com-transform-1.0.0-openapi. Use when a task mentions Transform or operations such as POST /jsontoxml, POST /xmltojson.
---

# Transform

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Transform API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wso2apistore.com-transform-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wso2apistore.com-transform-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gateway.wso2apistore.com/transform/1.0.0`.
4. Authentication: OAuth 2.0 (`default`).

## Operations (2)

- `POST /jsontoxml`
- `POST /xmltojson`

## Verify

Run `bun test` inside `packages/apisguru-apis-wso2apistore.com-transform-1.0.0-openapi/`.
