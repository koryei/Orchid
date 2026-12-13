---
name: apisguru-apis-fungenerators-com-taunt-1-5-swagger
description: Call the Taunt as a service API (version 1.5, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-taunt-1.5-swagger. Use when a task mentions Taunt as a service or operations such as GET /taunt/categories, GET /taunt/generate.
---

# Taunt as a service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Taunt as a service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-taunt-1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-taunt-1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (2)

- `GET /taunt/categories`: Get available taunt generation categories.
- `GET /taunt/generate`: Generated taunts in the given category

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-taunt-1.5-swagger/`.
