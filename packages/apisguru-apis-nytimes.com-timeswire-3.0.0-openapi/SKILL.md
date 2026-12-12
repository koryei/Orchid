---
name: apisguru-apis-nytimes-com-timeswire-3-0-0-openapi
description: Call the Times Newswire API API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-timeswire-3.0.0-openapi. Use when a task mentions Times Newswire API or operations such as GET /content.json, GET /content/{source}/{section}.json, GET /content/{source}/{section}/{time-period}.json.
---

# Times Newswire API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Times Newswire API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-timeswire-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-timeswire-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.nytimes.com/svc/news/v3`.
4. Authentication: API key (`apikey`).

## Operations (3)

- `GET /content.json`
- `GET /content/{source}/{section}.json`
- `GET /content/{source}/{section}/{time-period}.json`

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-timeswire-3.0.0-openapi/`.
