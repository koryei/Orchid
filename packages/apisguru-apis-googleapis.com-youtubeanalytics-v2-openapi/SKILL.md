---
name: apisguru-apis-googleapis-com-youtubeanalytics-v2-openapi
description: Call the YouTube Analytics API API (version v2, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi. Use when a task mentions YouTube Analytics API or operations such as youtubeAnalytics.groupItems.list, youtubeAnalytics.groupItems.insert, youtubeAnalytics.groupItems.delete.
---

# YouTube Analytics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the YouTube Analytics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://youtubeanalytics.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `youtubeAnalytics.groupItems.list` — `GET /v2/groupItems`: Returns a collection of group items that match the API request parameters.
- `youtubeAnalytics.groupItems.insert` — `POST /v2/groupItems`: Creates a group item.
- `youtubeAnalytics.groupItems.delete` — `DELETE /v2/groupItems`: Removes an item from a group.
- `youtubeAnalytics.groups.list` — `GET /v2/groups`: Returns a collection of groups that match the API request parameters.
- `youtubeAnalytics.groups.update` — `PUT /v2/groups`: Modifies a group.
- `youtubeAnalytics.groups.insert` — `POST /v2/groups`: Creates a group.
- `youtubeAnalytics.groups.delete` — `DELETE /v2/groups`: Deletes a group.
- `youtubeAnalytics.reports.query` — `GET /v2/reports`: Retrieve your YouTube Analytics reports.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi/`.
