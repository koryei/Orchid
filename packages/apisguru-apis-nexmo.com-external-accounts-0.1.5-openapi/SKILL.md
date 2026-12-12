---
name: apisguru-apis-nexmo-com-external-accounts-0-1-5-openapi
description: Call the External Accounts API API (version 0.1.5, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-external-accounts-0.1.5-openapi. Use when a task mentions External Accounts API or operations such as GetAllAccounts, CreateMessengerAccount, GetMessengerAccount.
---

# External Accounts API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the External Accounts API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-external-accounts-0.1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-external-accounts-0.1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/beta/chatapp-accounts`.
4. Authentication: HTTP Basic (`basicAuth`), HTTP Bearer (`bearerAuth`).

## Operations (9)

- `GetAllAccounts` — `GET /`: Retrieve all accounts you own
- `CreateMessengerAccount` — `POST /messenger`: Create a Messenger account
- `GetMessengerAccount` — `GET /messenger/{external_id}`: Retrieve a Messenger account
- `DeleteMessengerAccount` — `DELETE /messenger/{external_id}`: Delete a Messenger account
- `UpdateMessengerAccount` — `PATCH /messenger/{external_id}`: Update a Messenger account
- `GetVSMAccount` — `GET /viber_service_msg/{external_id}`: Retrieve a Viber Service Message account
- `GetWAAccount` — `GET /whatsapp/{external_id}`: Retrieve a Whatsapp account
- `LinkApplication` — `POST /{provider}/{external_id}/applications`: Link application to an account
- `UnliWithoutApplicationnkApplication` — `DELETE /{provider}/{external_id}/applications/{application_id}`: Unlink application from an account

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-external-accounts-0.1.5-openapi/`.
