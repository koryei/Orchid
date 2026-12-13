---
name: apisguru-apis-hubhopper-com-v5-swagger
description: Call the Hubhopper Partner Integration API(s) - Production API (version v5, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubhopper.com-v5-swagger. Use when a task mentions Hubhopper Partner Integration API(s) - Production or operations such as GET /categories, GET /categories/{categoryId}, GET /categories/{categoryId}/podcasts.
---

# Hubhopper Partner Integration API(s) - Production

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hubhopper Partner Integration API(s) - Production API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubhopper.com-v5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubhopper.com-v5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apis.hubhopper.com/partner`.
4. Authentication: API key (`apikey`), API key (`partnerid`).

## Operations (7)

- `GET /categories`: Get the list of all content categories.
- `GET /categories/{categoryId}`: Get specific content category.
- `GET /categories/{categoryId}/podcasts`: Get a list of all podcasts under a category.
- `GET /podcasts`: Get the list of all podcasts.
- `GET /podcasts/{podcastId}`: Get a single Podcast.
- `GET /podcasts/{podcastId}/episodes`: Get a list of all episodes under a podcast.
- `GET /util/languages`

## Verify

Run `bun test` inside `packages/apisguru-apis-hubhopper.com-v5-swagger/`.
