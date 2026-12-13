---
name: apisguru-apis-fungenerators-com-namegen-1-5-swagger
description: Call the Name Generation API API (version 1.5, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-namegen-1.5-swagger. Use when a task mentions Name Generation API or operations such as GET /name/categories, GET /name/generate.
---

# Name Generation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Name Generation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-namegen-1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-namegen-1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (2)

- `GET /name/categories`: Get available name generation categories.
- `GET /name/generate`: Generated names in the given category

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-namegen-1.5-swagger/`.
