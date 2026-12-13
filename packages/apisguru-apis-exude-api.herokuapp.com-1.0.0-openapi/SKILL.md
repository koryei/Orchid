---
name: apisguru-apis-exude-api-herokuapp-com-1-0-0-openapi
description: Call the Exude API Service API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-exude-api.herokuapp.com-1.0.0-openapi. Use when a task mentions Exude API Service or operations such as filterStoppings, filterFileDataStoppings.
---

# Exude API Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Exude API Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-exude-api.herokuapp.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-exude-api.herokuapp.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://exude-api.herokuapp.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `filterStoppings` — `POST /exude/{type}/data`: Filter the stopping words from the provided input data or links
- `filterFileDataStoppings` — `POST /exude/{type}/file`: Filter the stopping words from the provided input file

## Verify

Run `bun test` inside `packages/apisguru-apis-exude-api.herokuapp.com-1.0.0-openapi/`.
