---
name: apisguru-apis-microsoft-com-cognitiveservices-newssearch-1-b576e
description: Call the News Search Client API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-newssearch-1.0-swagger. Use when a task mentions News Search Client or operations such as NewsCategory, NewsSearch, NewsTrending.
---

# News Search Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the News Search Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-newssearch-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-newssearch-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cognitive.microsoft.com/bing/v7.0`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (3)

- `NewsCategory` — `GET /news`: The News Category API lets you search on Bing and get back a list of top news articles by…
- `NewsSearch` — `GET /news/search`: The News Search API lets you send a search query to Bing and get back a list of news that are…
- `NewsTrending` — `GET /news/trendingtopics`: The News Trending Topics API lets you search on Bing and get back a list of trending news topics…

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-newssearch-1.0-swagger/`.
