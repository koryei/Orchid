---
name: apisguru-apis-neowsapp-com-1-0-openapi
description: Call the NeoWs - (Near Earth Object Web Service) API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-neowsapp.com-1.0-openapi. Use when a task mentions NeoWs - (Near Earth Object Web Service) or operations such as retrieveNearEarthObjectFeed, retrieveNEOFeedToday, browseNearEarthObjects.
---

# NeoWs - (Near Earth Object Web Service)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NeoWs - (Near Earth Object Web Service) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-neowsapp.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-neowsapp.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://www.neowsapp.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `retrieveNearEarthObjectFeed` — `GET /rest/v1/feed`: Find Near Earth Objects by date
- `retrieveNEOFeedToday` — `GET /rest/v1/feed/today`: Find Near Earth Objects for today
- `browseNearEarthObjects` — `GET /rest/v1/neo/browse`: Browse the Near Earth Objects service
- `retrieveSentryRiskData` — `GET /rest/v1/neo/sentry`: Retrieve Sentry (Impact Risk ) Near Earth Objects
- `retrieveSentryRiskDataById` — `GET /rest/v1/neo/sentry/{asteroid_id}`: Retrieve Sentry (Impact Risk ) Near Earth Objectby ID
- `retrieveNearEarthObjectById` — `GET /rest/v1/neo/{asteroid_id}`: Find Near Earth Objects by id
- `retrieveCurrentNeoStatistics` — `GET /rest/v1/stats`: Get the Near Earth Object data set totals

## Verify

Run `bun test` inside `packages/apisguru-apis-neowsapp.com-1.0-openapi/`.
