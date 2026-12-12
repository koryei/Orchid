---
name: apisguru-apis-microsoft-com-cognitiveservices-websearch-1-b6432
description: Call the Web Search Client API (version 1.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-websearch-1.0-swagger. Use when a task mentions Web Search Client or operations such as WebSearch.
---

# Web Search Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Web Search Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-websearch-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-websearch-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cognitive.microsoft.com/bing/v7.0`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (1)

- `WebSearch` — `GET /search`: The Web Search API lets you send a search query to Bing and get back search results that include…

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-websearch-1.0-swagger/`.
