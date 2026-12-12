---
name: apisguru-apis-rapidapi-com-language-identification-1-0-0-swagger
description: Call the Language Identification (Prediction) API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rapidapi.com-language-identification-1.0.0-swagger. Use when a task mentions Language Identification (Prediction) or operations such as POST /recognize-language/.
---

# Language Identification (Prediction)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Language Identification (Prediction) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rapidapi.com-language-identification-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rapidapi.com-language-identification-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://language-identification-prediction.p.rapidapi.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `POST /recognize-language/`: Recognize Language

## Verify

Run `bun test` inside `packages/apisguru-apis-rapidapi.com-language-identification-1.0.0-swagger/`.
