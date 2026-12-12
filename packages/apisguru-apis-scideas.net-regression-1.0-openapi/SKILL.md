---
name: apisguru-apis-scideas-net-regression-1-0-openapi
description: Call the Regression analysis api API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-scideas.net-regression-1.0-openapi. Use when a task mentions Regression analysis api or operations such as POST /regression/api.
---

# Regression analysis api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Regression analysis api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-scideas.net-regression-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-scideas.net-regression-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://services.scideas.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /regression/api`: Returns regression analysis.

## Verify

Run `bun test` inside `packages/apisguru-apis-scideas.net-regression-1.0-openapi/`.
