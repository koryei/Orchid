---
name: apisguru-apis-daniweb-com-4-openapi
description: Call the DaniWeb Connect API API (version 4, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-daniweb.com-4-openapi. Use when a task mentions DaniWeb Connect API or operations such as GET /apps, GET /apps/{ID}, GET /audiences.
---

# DaniWeb Connect API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DaniWeb Connect API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-daniweb.com-4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-daniweb.com-4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.daniweb.com/connect/api/v4`.
4. Authentication: OAuth 2.0 (`explicitflow`), OAuth 2.0 (`implicitflow`).

## Operations (25 of 67 shown)

- `GET /apps`: Fetch all Daniapps that are currently in production mode.
- `GET /apps/{ID}`: Fetch an array of Daniapps that are currently in production mode.
- `GET /audiences`: Fetch all Daniapp audience segments that comprise the current access token's bubble.
- `GET /audiences/{ID}`: Fetch an array of Daniapp audience segments that comprise the current access token's bubble.
- `POST /audiences/{ID}/memberships`: Create a membership record for the OAuth'ed end-user based on the current audience segment/bubble…
- `GET /autocompletes`: Retrieve an array of names and locations, filtered by category, that begin with the query string…
- `POST /conversations/schedules`: Paginated report of information about messages contributed by conversation and date.
- `POST /conversations/searches`: Fetch messages authored from within the current bubble that match a query string passed in as a…
- `GET /conversations/statuses`: Retrieve conversations that you are participating in with users who exists within the same bubble…
- `GET /conversations/{ID}`: Fetch an array of conversations.
- `GET /conversations/{ID}/messages`: Retrieve the last {limit} messages in the conversation, provided the conversations exist within…
- `POST /conversations/{ID}/messages`: Post a message to a conversation that is with a user who exists within the current access token's…
- `POST /conversations/{ID}/schedules`: Paginated report of information about messages contributed by conversation and date.
- `POST /conversations/{ID}/searches`: Fetch messages authored from within specified conversations that match a query string passed in as…
- `GET /conversations/{ID}/statuses`: Status information about your current relationship with one or more conversations you…
- `PATCH /conversations/{ID}/statuses`: Archive or unarchive a conversation that is with a user who exists within the same bubble.
- `GET /groups`: Fetch an array of all groups that were created by users existing within the current access token's…
- `POST /groups`: Create a new group for other members to join.
- `POST /groups/messages/metadata/filters`: Paginated listing of messages filtered by arbitrary metadata criteria.
- `GET /groups/messages/{ID}`: Fetch an array of group messages.
- `DELETE /groups/messages/{ID}`: Delete an array of group messages.
- `GET /groups/messages/{ID}/metadata`: Retrieve all key/value pairs attached to the current message that you have access to, so long as…
- `POST /groups/messages/{ID}/metadata`: Attach one-to-many key/value pairs of metadata to a group message, so long as the user who…
- `GET /groups/messages/{ID}/metadata/collections`: Retrieve all key/value pairs attached to the current message that you have access to, so long as…
- `POST /groups/schedules`: Paginated report of information about messages contributed by group and date.

## Verify

Run `bun test` inside `packages/apisguru-apis-daniweb.com-4-openapi/`.
