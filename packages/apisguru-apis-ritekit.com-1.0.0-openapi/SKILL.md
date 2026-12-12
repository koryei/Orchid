---
name: apisguru-apis-ritekit-com-1-0-0-openapi
description: Call the RiteKit API API (version 1.0.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ritekit.com-1.0.0-openapi. Use when a task mentions RiteKit API or operations such as Auto-Emojify, Emoji Suggestions, Animate Image.
---

# RiteKit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RiteKit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ritekit.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ritekit.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ritekit.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `Auto-Emojify` — `GET /v1/emoji/auto-emojify`: Auto-Emojify
- `Emoji Suggestions` — `GET /v1/emoji/suggestions`: Emoji Suggestions
- `Animate Image` — `GET /v1/images/animate`: Animate Image
- `Company Logo` — `GET /v1/images/logo`: Company Logo
- `Text to Image` — `GET /v1/images/quote`: Text to Image
- `List of CTAs` — `GET /v1/link/cta`: List of CTAs
- `Shorten Link` — `GET /v1/link/short-link`: Shorten Link
- `Trending Hashtags` — `GET /v1/search/trending`: Trending Hashtags
- `Auto-Hashtag` — `GET /v1/stats/auto-hashtag`: Auto-Hashtag
- `Hashtag Suggestions` — `GET /v1/stats/hashtag-suggestions`: Hashtag Suggestions
- `Hashtag History` — `GET /v1/stats/history/{hashtag}`: Hashtag History
- `Hashtag Stats` — `GET /v1/stats/multiple-hashtags`: Hashtag Stats
- `Hashtags cleaner` — `GET /v2/instagram/hashtags-cleaner`: Hashtags cleaner

## Verify

Run `bun test` inside `packages/apisguru-apis-ritekit.com-1.0.0-openapi/`.
