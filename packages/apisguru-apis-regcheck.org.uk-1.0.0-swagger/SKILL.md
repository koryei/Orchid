---
name: apisguru-apis-regcheck-org-uk-1-0-0-swagger
description: Call the Car Registration API API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-regcheck.org.uk-1.0.0-swagger. Use when a task mentions Car Registration API or operations such as Check.
---

# Car Registration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Car Registration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-regcheck.org.uk-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-regcheck.org.uk-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://regcheck.local/infiniteloopltd/CarRegistration/1.0.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `Check` — `GET /Check`: Gets details of a UK Vehicle

## Verify

Run `bun test` inside `packages/apisguru-apis-regcheck.org.uk-1.0.0-swagger/`.
