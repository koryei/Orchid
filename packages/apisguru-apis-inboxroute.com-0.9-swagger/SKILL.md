---
name: apisguru-apis-inboxroute-com-0-9-swagger
description: Call the Mailsquad API (version 0.9, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-inboxroute.com-0.9-swagger. Use when a task mentions Mailsquad or operations such as GET /contacts, GET /contacts/lists, POST /contacts/lists.
---

# Mailsquad

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mailsquad API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-inboxroute.com-0.9-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-inboxroute.com-0.9-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.inboxroute.com/api`.
4. Authentication: API key (`mqApiKey`).

## Operations (8)

- `GET /contacts`: Get a paged result of contacts from a list
- `GET /contacts/lists`: Get a paged result of contact lists.
- `POST /contacts/lists`: Add a new contact list
- `PUT /contacts/lists/{listid}`: Update an existing contact list
- `DELETE /contacts/lists/{listid}`: Delete an existing contact list
- `PUT /contacts/{contactid}`: Update an existing contact
- `DELETE /contacts/{contactid}`: Delete an existing contact
- `POST /subscription/{listid}`: Subscribe an email address to a list.

## Verify

Run `bun test` inside `packages/apisguru-apis-inboxroute.com-0.9-swagger/`.
