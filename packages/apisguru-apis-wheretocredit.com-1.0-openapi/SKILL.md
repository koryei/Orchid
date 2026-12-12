---
name: apisguru-apis-wheretocredit-com-1-0-openapi
description: Call the Where to Credit API API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wheretocredit.com-1.0-openapi. Use when a task mentions Where to Credit API or operations such as POST /api/1.0/calculate, GET /api/1.0/programs.
---

# Where to Credit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Where to Credit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wheretocredit.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wheretocredit.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`api-key`).

## Operations (2)

- `POST /api/1.0/calculate`: Calculates the number of miles earned for every frequent flyer program.
- `GET /api/1.0/programs`: Lists all supported frequent flyer programs.

## Verify

Run `bun test` inside `packages/apisguru-apis-wheretocredit.com-1.0-openapi/`.
