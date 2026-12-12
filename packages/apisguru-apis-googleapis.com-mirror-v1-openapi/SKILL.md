---
name: apisguru-apis-googleapis-com-mirror-v1-openapi
description: Call the Google Mirror API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mirror-v1-openapi. Use when a task mentions Google Mirror or operations such as mirror.accounts.insert, mirror.contacts.list, mirror.contacts.insert.
---

# Google Mirror

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Mirror API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mirror-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mirror-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/mirror/v1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `mirror.accounts.insert` — `POST /accounts/{userToken}/{accountType}/{accountName}`: Inserts a new account for a user
- `mirror.contacts.list` — `GET /contacts`: Retrieves a list of contacts for the authenticated user.
- `mirror.contacts.insert` — `POST /contacts`: Inserts a new contact.
- `mirror.contacts.get` — `GET /contacts/{id}`: Gets a single contact by ID.
- `mirror.contacts.update` — `PUT /contacts/{id}`: Updates a contact in place.
- `mirror.contacts.delete` — `DELETE /contacts/{id}`: Deletes a contact.
- `mirror.contacts.patch` — `PATCH /contacts/{id}`: Updates a contact in place.
- `mirror.locations.list` — `GET /locations`: Retrieves a list of locations for the user.
- `mirror.locations.get` — `GET /locations/{id}`: Gets a single location by ID.
- `mirror.settings.get` — `GET /settings/{id}`: Gets a single setting by ID.
- `mirror.subscriptions.list` — `GET /subscriptions`: Retrieves a list of subscriptions for the authenticated user and service.
- `mirror.subscriptions.insert` — `POST /subscriptions`: Creates a new subscription.
- `mirror.subscriptions.update` — `PUT /subscriptions/{id}`: Updates an existing subscription in place.
- `mirror.subscriptions.delete` — `DELETE /subscriptions/{id}`: Deletes a subscription.
- `mirror.timeline.list` — `GET /timeline`: Retrieves a list of timeline items for the authenticated user.
- `mirror.timeline.insert` — `POST /timeline`: Inserts a new item into the timeline.
- `mirror.timeline.get` — `GET /timeline/{id}`: Gets a single timeline item by ID.
- `mirror.timeline.update` — `PUT /timeline/{id}`: Updates a timeline item in place.
- `mirror.timeline.delete` — `DELETE /timeline/{id}`: Deletes a timeline item.
- `mirror.timeline.patch` — `PATCH /timeline/{id}`: Updates a timeline item in place.
- `mirror.timeline.attachments.list` — `GET /timeline/{itemId}/attachments`: Returns a list of attachments for a timeline item.
- `mirror.timeline.attachments.insert` — `POST /timeline/{itemId}/attachments`: Adds a new attachment to a timeline item.
- `mirror.timeline.attachments.get` — `GET /timeline/{itemId}/attachments/{attachmentId}`: Retrieves an attachment on a timeline item by item ID and attachment ID.
- `mirror.timeline.attachments.delete` — `DELETE /timeline/{itemId}/attachments/{attachmentId}`: Deletes an attachment from a timeline item.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mirror-v1-openapi/`.
