---
name: apisguru-apis-microsoft-com-cognitiveservices-videosearch-eaddf
description: Call the Video Search Client API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger. Use when a task mentions Video Search Client or operations such as VideosDetails, VideosSearch, VideosTrending.
---

# Video Search Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Video Search Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cognitive.microsoft.com/bing/v7.0`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (3)

- `VideosDetails` — `GET /videos/details`: The Video Detail Search API lets you search on Bing and get back insights about a video, such as…
- `VideosSearch` — `GET /videos/search`: The Video Search API lets you send a search query to Bing and get back a list of videos that are…
- `VideosTrending` — `GET /videos/trending`: The Video Trending Search API lets you search on Bing and get back a list of videos that are…

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger/`.
