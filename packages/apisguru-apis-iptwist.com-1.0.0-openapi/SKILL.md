---
name: apisguru-apis-iptwist-com-1-0-0-openapi
description: Call the ipTwist API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-iptwist.com-1.0.0-openapi. Use when a task mentions ipTwist or operations such as POST /.
---

# ipTwist

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ipTwist API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-iptwist.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-iptwist.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (1)

- `POST /`: Geolocate a given IP address

## Verify

Run `bun test` inside `packages/apisguru-apis-iptwist.com-1.0.0-openapi/`.
