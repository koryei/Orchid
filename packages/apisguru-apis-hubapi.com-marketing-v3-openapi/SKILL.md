---
name: apisguru-apis-hubapi-com-marketing-v3-openapi
description: Call the Marketing Events API (version v3, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-marketing-v3-openapi. Use when a task mentions Marketing Events or operations such as post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/createcreate, post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-createcrea…, post-/marketing/v3/marketing-events/eventscreate.
---

# Marketing Events

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Marketing Events API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-marketing-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-marketing-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: API key (`developerhapikey`), OAuth 2.0 (`oauth2legacy`), API key (`privateappslegacy`).

## Operations (16)

- `post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/createcreate` — `POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create`: Record
- `post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-createcrea…` — `POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create`: Record
- `post-/marketing/v3/marketing-events/eventscreate` — `POST /marketing/v3/marketing-events/events`: Create a marketing event
- `post-/marketing/v3/marketing-events/events/deletearchive` — `POST /marketing/v3/marketing-events/events/delete`: Delete multiple marketing events
- `get-/marketing/v3/marketing-events/events/searchdoSearch` — `GET /marketing/v3/marketing-events/events/search`: Search for marketing events
- `post-/marketing/v3/marketing-events/events/upsertdoUpsert` — `POST /marketing/v3/marketing-events/events/upsert`: Create or update multiple marketing events
- `get-/marketing/v3/marketing-events/events/{externalEventId}getById` — `GET /marketing/v3/marketing-events/events/{externalEventId}`: Get a marketing event
- `put-/marketing/v3/marketing-events/events/{externalEventId}replace` — `PUT /marketing/v3/marketing-events/events/{externalEventId}`: Create or update a marketing event
- `delete-/marketing/v3/marketing-events/events/{externalEventId}archive` — `DELETE /marketing/v3/marketing-events/events/{externalEventId}`: Delete a marketing event
- `patch-/marketing/v3/marketing-events/events/{externalEventId}update` — `PATCH /marketing/v3/marketing-events/events/{externalEventId}`: Update a marketing event
- `post-/marketing/v3/marketing-events/events/{externalEventId}/canceldoCancel` — `POST /marketing/v3/marketing-events/events/{externalEventId}/cancel`: Mark a marketing event as cancelled
- `post-/marketing/v3/marketing-events/events/{externalEventId}/completecomplete` — `POST /marketing/v3/marketing-events/events/{externalEventId}/complete`
- `post-/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsertdoEmailU…` — `POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert`: Record
- `post-/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsertdoUpsertById` — `POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert`: Record
- `get-/marketing/v3/marketing-events/{appId}/settingsgetAll` — `GET /marketing/v3/marketing-events/{appId}/settings`: Retrieve the application settings
- `post-/marketing/v3/marketing-events/{appId}/settingscreate` — `POST /marketing/v3/marketing-events/{appId}/settings`: Update the application settings

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-marketing-v3-openapi/`.
