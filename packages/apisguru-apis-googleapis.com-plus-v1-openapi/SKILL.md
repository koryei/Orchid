---
name: apisguru-apis-googleapis-com-plus-v1-openapi
description: Call the Google+ API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-plus-v1-openapi. Use when a task mentions Google+ API or operations such as plus.activities.search, plus.activities.get, plus.comments.list.
---

# Google+ API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google+ API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-plus-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-plus-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/plus/v1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `plus.activities.search` — `GET /activities`: Shut down.
- `plus.activities.get` — `GET /activities/{activityId}`: Shut down.
- `plus.comments.list` — `GET /activities/{activityId}/comments`: Shut down.
- `plus.people.listByActivity` — `GET /activities/{activityId}/people/{collection}`: Shut down.
- `plus.comments.get` — `GET /comments/{commentId}`: Shut down.
- `plus.people.search` — `GET /people`: Shut down.
- `plus.people.get` — `GET /people/{userId}`: Get a person's profile.
- `plus.activities.list` — `GET /people/{userId}/activities/{collection}`: Shut down.
- `plus.people.list` — `GET /people/{userId}/people/{collection}`: List all of the people in the specified collection.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-plus-v1-openapi/`.
