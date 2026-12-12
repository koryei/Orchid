---
name: apisguru-apis-peel-ci-com-1-0-0-swagger
description: Call the Peel Tune-in API API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-peel-ci.com-1.0.0-swagger. Use when a task mentions Peel Tune-in API or operations such as getRelatedHashtags, getTrendingShows, getTuneinLinks.
---

# Peel Tune-in API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Peel Tune-in API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-peel-ci.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-peel-ci.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://hashtag.peel-ci.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `getRelatedHashtags` — `GET /hashtag/related`: Gets related hashtags for a show.
- `getTrendingShows` — `GET /hashtag/trendingShows`: Gets trending shows.
- `getTuneinLinks` — `GET /hashtag/tuneinlinks`: Gets tunein URLs (links) from either a tweet, hashtags, @mentions, or show ID.
- `getHealth` — `GET /health`: Get health of Tune-in service (which includes its uptime).
- `getStatuses` — `GET /status/{showID}`: Gets the last 100 statuses for this show.

## Verify

Run `bun test` inside `packages/apisguru-apis-peel-ci.com-1.0.0-swagger/`.
