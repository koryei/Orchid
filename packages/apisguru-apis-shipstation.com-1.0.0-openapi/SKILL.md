---
name: apisguru-apis-shipstation-com-1-0-0-openapi
description: Call the shipstation API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shipstation.com-1.0.0-openapi. Use when a task mentions shipstation or operations such as List All Questions, Create a New Question.
---

# shipstation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the shipstation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shipstation.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shipstation.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://polls.apiblueprint.org`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `List All Questions` — `GET /questions`: List All Questions
- `Create a New Question` — `POST /questions`: Create a New Question

## Verify

Run `bun test` inside `packages/apisguru-apis-shipstation.com-1.0.0-openapi/`.
