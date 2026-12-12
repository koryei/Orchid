---
name: apisguru-apis-giphy-com-1-0-openapi
description: Call the Giphy API API (version 1.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-giphy.com-1.0-openapi. Use when a task mentions Giphy API or operations such as getGifsById, randomGif, searchGifs.
---

# Giphy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Giphy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-giphy.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-giphy.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.giphy.com/v1`.
4. Authentication: API key (`apikey`).

## Operations (10)

- `getGifsById` — `GET /gifs`: Get GIFs by ID
- `randomGif` — `GET /gifs/random`: Random GIF
- `searchGifs` — `GET /gifs/search`: Search GIFs
- `translateGif` — `GET /gifs/translate`: Translate phrase to GIF
- `trendingGifs` — `GET /gifs/trending`: Trending GIFs
- `getGifById` — `GET /gifs/{gifId}`: Get GIF by Id
- `randomSticker` — `GET /stickers/random`: Random Sticker
- `searchStickers` — `GET /stickers/search`: Search Stickers
- `translateSticker` — `GET /stickers/translate`: Translate phrase to Sticker
- `trendingStickers` — `GET /stickers/trending`: Trending Stickers

## Verify

Run `bun test` inside `packages/apisguru-apis-giphy.com-1.0-openapi/`.
