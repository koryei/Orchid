---
name: apisguru-apis-remove-bg-1-0-0-openapi
description: Call the Background Removal API API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-remove.bg-1.0.0-openapi. Use when a task mentions Background Removal API or operations such as GET /account, POST /improve, POST /removebg.
---

# Background Removal API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Background Removal API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-remove.bg-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-remove.bg-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.remove.bg/v1.0`.
4. Authentication: API key (`APIKeyHeader`).

## Operations (3)

- `GET /account`: Fetch credit balance and free API calls.
- `POST /improve`: Submit an image to the remove.bg Improvement program Contribute an image that remove.bg is…
- `POST /removebg`: Remove the background of an image

## Verify

Run `bun test` inside `packages/apisguru-apis-remove.bg-1.0.0-openapi/`.
