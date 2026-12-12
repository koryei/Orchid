---
name: apisguru-apis-klarna-com-openai-v0-openapi
description: Call the Open AI Klarna product Api API (version v0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-klarna.com-openai-v0-openapi. Use when a task mentions Open AI Klarna product Api or operations such as productsUsingGET.
---

# Open AI Klarna product Api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open AI Klarna product Api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-klarna.com-openai-v0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-klarna.com-openai-v0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.klarna.com/us/shopping`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `productsUsingGET` — `GET /public/openai/v0/products`: API for fetching Klarna product information

## Verify

Run `bun test` inside `packages/apisguru-apis-klarna.com-openai-v0-openapi/`.
