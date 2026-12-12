---
name: apisguru-apis-betfair-com-1-0-1423-openapi
description: Call the Betfair: Exchange Streaming API API (version 1.0.1423, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-betfair.com-1.0.1423-openapi. Use when a task mentions Betfair: Exchange Streaming API or operations such as POST /request.
---

# Betfair: Exchange Streaming API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Betfair: Exchange Streaming API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-betfair.com-1.0.1423-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-betfair.com-1.0.1423-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://stream-api.betfair.com:443/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /request`: This is a socket protocol delimited by CRLF (not http)

## Verify

Run `bun test` inside `packages/apisguru-apis-betfair.com-1.0.1423-openapi/`.
