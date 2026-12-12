---
name: apisguru-apis-whapi-com-numbers-2-0-swagger
description: Call the Numbers API API (version 2.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whapi.com-numbers-2.0-swagger. Use when a task mentions Numbers API or operations such as getRandomNumbers.
---

# Numbers API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Numbers API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whapi.com-numbers-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whapi.com-numbers-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.whapi.com/v2/numbers`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getRandomNumbers` — `GET /generate/integers`: This method is used to generate random numbers for your app.

## Verify

Run `bun test` inside `packages/apisguru-apis-whapi.com-numbers-2.0-swagger/`.
