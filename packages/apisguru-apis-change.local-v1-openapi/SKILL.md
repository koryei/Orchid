---
name: apisguru-apis-change-local-v1-openapi
description: Call the API V1 API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-change.local-v1-openapi. Use when a task mentions API V1 or operations such as GET /api/v1/donations/carboncalculate, GET /api/v1/donations/carbonstats, POST /api/v1/donations/create.
---

# API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-change.local-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-change.local-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://change.local`.
4. Authentication: HTTP Basic (`basicauth`).

## Operations (8)

- `GET /api/v1/donations/carbon_calculate`: Calculate shipping carbon offset
- `GET /api/v1/donations/carbon_stats`: Retrieve carbon offset stats
- `POST /api/v1/donations/create`: Create a donation
- `GET /api/v1/donations/crypto_calculate`: Calculate crypto carbon offset
- `GET /api/v1/donations/index`: List your donations
- `GET /api/v1/donations/show`: Retrieve a donation
- `GET /api/v1/nonprofits/list`: Search a nonprofit
- `GET /api/v1/nonprofits/show`: Show a nonprofit

## Verify

Run `bun test` inside `packages/apisguru-apis-change.local-v1-openapi/`.
