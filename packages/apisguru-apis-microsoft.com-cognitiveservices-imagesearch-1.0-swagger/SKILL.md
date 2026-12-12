---
name: apisguru-apis-microsoft-com-cognitiveservices-imagesearch-fef70
description: Call the Image Search Client API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-microsoft.com-cognitiveservices-imagesearch-1.0-swagger. Use when a task mentions Image Search Client or operations such as ImagesDetails, ImagesSearch, ImagesTrending.
---

# Image Search Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Image Search Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-microsoft.com-cognitiveservices-imagesearch-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-microsoft.com-cognitiveservices-imagesearch-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cognitive.microsoft.com/bing/v7.0`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (3)

- `ImagesDetails` — `GET /images/details`: The Image Detail Search API lets you search on Bing and get back insights about an image, such as…
- `ImagesSearch` — `GET /images/search`: The Image Search API lets you send a search query to Bing and get back a list of relevant images…
- `ImagesTrending` — `GET /images/trending`: The Image Trending Search API lets you search on Bing and get back a list of images that are…

## Verify

Run `bun test` inside `packages/apisguru-apis-microsoft.com-cognitiveservices-imagesearch-1.0-swagger/`.
