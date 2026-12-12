---
name: apisguru-apis-nytimes-com-semantic-api-2-0-0-openapi
description: Call the Semantic API API (version 2.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-semanticapi-2.0.0-openapi. Use when a task mentions Semantic API or operations such as GET /name/{concept-type}/{specific-concept}.json, GET /search.json.
---

# Semantic API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Semantic API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-semantic_api-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-semantic_api-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.nytimes.com/svc/semantic/v2/concept`.
4. Authentication: API key (`apikey`).

## Operations (2)

- `GET /name/{concept-type}/{specific-concept}.json`
- `GET /search.json`

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-semantic_api-2.0.0-openapi/`.
