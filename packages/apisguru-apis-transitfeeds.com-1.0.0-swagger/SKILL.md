---
name: apisguru-apis-transitfeeds-com-1-0-0-swagger
description: Call the TransitFeeds API API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-transitfeeds.com-1.0.0-swagger. Use when a task mentions TransitFeeds API or operations such as getFeedVersions, getFeeds, getLatestFeedVersion.
---

# TransitFeeds API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TransitFeeds API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-transitfeeds.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-transitfeeds.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.transitfeeds.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `getFeedVersions` — `GET /getFeedVersions`: Retrieve a list of versions of specified (or all) feeds.
- `getFeeds` — `GET /getFeeds`: Retrieve a list of feeds.
- `getLatestFeedVersion` — `GET /getLatestFeedVersion`: Retrieve the download URL for the latest version of a feed.
- `getLocations` — `GET /getLocations`: Retrieve a list of locations.

## Verify

Run `bun test` inside `packages/apisguru-apis-transitfeeds.com-1.0.0-swagger/`.
