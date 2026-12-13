---
name: apisguru-apis-etherpad-local-1-2-15-openapi
description: Call the Etherpad API API (version 1.2.15, 96 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-etherpad.local-1.2.15-openapi. Use when a task mentions Etherpad API or operations such as appendChatMessageUsingGET, appendChatMessageUsingPOST, appendTextUsingGET.
---

# Etherpad API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Etherpad API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-etherpad.local-1.2.15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-etherpad.local-1.2.15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://etherpad.local`.
4. Authentication: API key (`ApiKey`).

## Operations (25 of 96 shown)

- `appendChatMessageUsingGET` — `GET /appendChatMessage`: appends a chat message
- `appendChatMessageUsingPOST` — `POST /appendChatMessage`: appends a chat message
- `appendTextUsingGET` — `GET /appendText`
- `appendTextUsingPOST` — `POST /appendText`
- `checkTokenUsingGET` — `GET /checkToken`: returns ok when the current api token is valid
- `checkTokenUsingPOST` — `POST /checkToken`: returns ok when the current api token is valid
- `copyPadUsingGET` — `GET /copyPad`
- `copyPadUsingPOST` — `POST /copyPad`
- `copyPadWithoutHistoryUsingGET` — `GET /copyPadWithoutHistory`
- `copyPadWithoutHistoryUsingPOST` — `POST /copyPadWithoutHistory`
- `createAuthorUsingGET` — `GET /createAuthor`: creates a new author
- `createAuthorUsingPOST` — `POST /createAuthor`: creates a new author
- `createAuthorIfNotExistsForUsingGET` — `GET /createAuthorIfNotExistsFor`: this functions helps you to map your application author ids to Etherpad author ids
- `createAuthorIfNotExistsForUsingPOST` — `POST /createAuthorIfNotExistsFor`: this functions helps you to map your application author ids to Etherpad author ids
- `createDiffHTMLUsingGET` — `GET /createDiffHTML`
- `createDiffHTMLUsingPOST` — `POST /createDiffHTML`
- `createGroupUsingGET` — `GET /createGroup`: creates a new group
- `createGroupUsingPOST` — `POST /createGroup`: creates a new group
- `createGroupIfNotExistsForUsingGET` — `GET /createGroupIfNotExistsFor`: this functions helps you to map your application group ids to Etherpad group ids
- `createGroupIfNotExistsForUsingPOST` — `POST /createGroupIfNotExistsFor`: this functions helps you to map your application group ids to Etherpad group ids
- `createGroupPadUsingGET` — `GET /createGroupPad`: creates a new pad in this group
- `createGroupPadUsingPOST` — `POST /createGroupPad`: creates a new pad in this group
- `createPadUsingGET` — `GET /createPad`: creates a new (non-group) pad.
- `createPadUsingPOST` — `POST /createPad`: creates a new (non-group) pad.
- `createSessionUsingGET` — `GET /createSession`: creates a new session. validUntil is an unix timestamp in seconds

## Verify

Run `bun test` inside `packages/apisguru-apis-etherpad.local-1.2.15-openapi/`.
