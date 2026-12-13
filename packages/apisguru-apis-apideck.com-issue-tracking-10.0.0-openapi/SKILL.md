---
name: apisguru-apis-apideck-com-issue-tracking-10-0-0-openapi
description: Call the Issue Tracking API API (version 10.0.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi. Use when a task mentions Issue Tracking API or operations such as collectionsAll, collectionsOne, collectionTagsAll.
---

# Issue Tracking API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Issue Tracking API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (15)

- `collectionsAll` — `GET /issue-tracking/collections`: List Collections
- `collectionsOne` — `GET /issue-tracking/collections/{collection_id}`: Get Collection
- `collectionTagsAll` — `GET /issue-tracking/collections/{collection_id}/tags`: List Tags
- `collectionTicketsAll` — `GET /issue-tracking/collections/{collection_id}/tickets`: List Tickets
- `collectionTicketsAdd` — `POST /issue-tracking/collections/{collection_id}/tickets`: Create Ticket
- `collectionTicketsOne` — `GET /issue-tracking/collections/{collection_id}/tickets/{ticket_id}`: Get Ticket
- `collectionTicketsDelete` — `DELETE /issue-tracking/collections/{collection_id}/tickets/{ticket_id}`: Delete Ticket
- `collectionTicketsUpdate` — `PATCH /issue-tracking/collections/{collection_id}/tickets/{ticket_id}`: Update Ticket
- `collectionTicketCommentsAll` — `GET /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments`: List Comments
- `collectionTicketCommentsAdd` — `POST /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments`: Create Comment
- `collectionTicketCommentsOne` — `GET /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}`: Get Comment
- `collectionTicketCommentsDelete` — `DELETE /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}`: Delete Comment
- `collectionTicketCommentsUpdate` — `PATCH /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}`: Update Comment
- `collectionUsersAll` — `GET /issue-tracking/collections/{collection_id}/users`: List Users
- `collectionUsersOne` — `GET /issue-tracking/collections/{collection_id}/users/{id}`: Get user

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi/`.
