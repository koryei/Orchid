---
name: apisguru-apis-adafruit-com-2-0-0-swagger
description: Call the Adafruit IO REST API API (version 2.0.0, 71 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adafruit.com-2.0.0-swagger. Use when a task mentions Adafruit IO REST API or operations such as currentUser, createWebhookFeedData, createRawWebhookFeedData.
---

# Adafruit IO REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adafruit IO REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adafruit.com-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adafruit.com-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://io.adafruit.com/api/v2`.
4. Authentication: API key (`HeaderKey`), API key (`HeaderSignature`), API key (`QueryKey`).

## Operations (25 of 71 shown)

- `currentUser` — `GET /user`: Get information about the current user
- `createWebhookFeedData` — `POST /webhooks/feed/:token`: Send data to a feed via webhook URL.
- `createRawWebhookFeedData` — `POST /webhooks/feed/:token/raw`: Send arbitrary data to a feed via webhook URL.
- `allActivities` — `GET /{username}/activities`: All activities for current user
- `destroyActivities` — `DELETE /{username}/activities`: All activities for current user
- `getActivity` — `GET /{username}/activities/{type}`: Get activities by type for current user
- `allDashboards` — `GET /{username}/dashboards`: All dashboards for current user
- `createDashboard` — `POST /{username}/dashboards`: Create a new Dashboard
- `allBlocks` — `GET /{username}/dashboards/{dashboard_id}/blocks`: All blocks for current user
- `createBlock` — `POST /{username}/dashboards/{dashboard_id}/blocks`: Create a new Block
- `getBlock` — `GET /{username}/dashboards/{dashboard_id}/blocks/{id}`: Returns Block based on ID
- `replaceBlock` — `PUT /{username}/dashboards/{dashboard_id}/blocks/{id}`: Replace an existing Block
- `destroyBlock` — `DELETE /{username}/dashboards/{dashboard_id}/blocks/{id}`: Delete an existing Block
- `updateBlock` — `PATCH /{username}/dashboards/{dashboard_id}/blocks/{id}`: Update properties of an existing Block
- `getDashboard` — `GET /{username}/dashboards/{id}`: Returns Dashboard based on ID
- `replaceDashboard` — `PUT /{username}/dashboards/{id}`: Replace an existing Dashboard
- `destroyDashboard` — `DELETE /{username}/dashboards/{id}`: Delete an existing Dashboard
- `updateDashboard` — `PATCH /{username}/dashboards/{id}`: Update properties of an existing Dashboard
- `allFeeds` — `GET /{username}/feeds`: All feeds for current user
- `createFeed` — `POST /{username}/feeds`: Create a new Feed
- `getFeed` — `GET /{username}/feeds/{feed_key}`: Get feed by feed key
- `replaceFeed` — `PUT /{username}/feeds/{feed_key}`: Replace an existing Feed
- `destroyFeed` — `DELETE /{username}/feeds/{feed_key}`: Delete an existing Feed
- `updateFeed` — `PATCH /{username}/feeds/{feed_key}`: Update properties of an existing Feed
- `allData` — `GET /{username}/feeds/{feed_key}/data`: Get all data for the given feed

## Verify

Run `bun test` inside `packages/apisguru-apis-adafruit.com-2.0.0-swagger/`.
