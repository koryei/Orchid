---
name: apisguru-apis-zoomconnect-com-1-swagger
description: Call the www.zoomconnect.com API (version 1, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zoomconnect.com-1-swagger. Use when a task mentions www.zoomconnect.com or operations such as getBalance, getStatistics, transfer.
---

# www.zoomconnect.com

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the www.zoomconnect.com API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zoomconnect.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zoomconnect.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.zoomconnect.com/app`.
4. Authentication: API key (`email`), API key (`token`).

## Operations (25 of 54 shown)

- `getBalance` — `GET /api/rest/v1/account/balance`: balance
- `getStatistics` — `GET /api/rest/v1/account/statistics`: statistics
- `transfer` — `POST /api/rest/v1/account/transfer`: transfer
- `search` — `GET /api/rest/v1/account/user`: search
- `PUT /api/rest/v1/account/user`: create
- `getUser` — `GET /api/rest/v1/account/user/{userId}`: getUser
- `POST /api/rest/v1/account/user/{userId}`: update
- `GET /api/rest/v1/contacts/all`: all
- `POST /api/rest/v1/contacts/create`: create
- `GET /api/rest/v1/contacts/{contactId}`: get
- `POST /api/rest/v1/contacts/{contactId}`: update
- `DELETE /api/rest/v1/contacts/{contactId}`: delete
- `GET /api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}`: removeFromGroup
- `POST /api/rest/v1/contacts/{contactId}/addFromGroup/{groupId}`: removeFromGroup
- `GET /api/rest/v1/contacts/{contactId}/addToGroup/{groupId}`: addToGroup
- `POST /api/rest/v1/contacts/{contactId}/addToGroup/{groupId}`: addToGroup
- `GET /api/rest/v1/groups/all`: all
- `POST /api/rest/v1/groups/create`: create
- `GET /api/rest/v1/groups/{groupId}`: get
- `POST /api/rest/v1/groups/{groupId}`: update
- `DELETE /api/rest/v1/groups/{groupId}`: delete
- `GET /api/rest/v1/groups/{groupId}/addContact/{contactId}`: addContact
- `POST /api/rest/v1/groups/{groupId}/addContact/{contactId}`: addContact
- `GET /api/rest/v1/groups/{groupId}/removeContact/{contactId}`: removeContact
- `POST /api/rest/v1/groups/{groupId}/removeContact/{contactId}`: removeContact

## Verify

Run `bun test` inside `packages/apisguru-apis-zoomconnect.com-1-swagger/`.
