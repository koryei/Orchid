---
name: apisguru-apis-omdbapi-com-1-swagger
description: Call the OMDb API (version 1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-omdbapi.com-1-swagger. Use when a task mentions OMDb or operations such as GetOMDb Search.
---

# OMDb

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OMDb API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-omdbapi.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-omdbapi.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://www.omdbapi.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GetOMDb Search` — `GET /`: OMDb Search

## Verify

Run `bun test` inside `packages/apisguru-apis-omdbapi.com-1-swagger/`.
