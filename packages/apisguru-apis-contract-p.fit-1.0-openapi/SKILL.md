---
name: apisguru-apis-contract-p-fit-1-0-openapi
description: Call the Contract.fit API API (version 1.0, 138 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-contract-p.fit-1.0-openapi. Use when a task mentions Contract.fit API or operations such as getreleasenotes, getversion, postauth.
---

# Contract.fit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Contract.fit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-contract-p.fit-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-contract-p.fit-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//cfportal.contract-p.fit/api`.
4. Authentication: HTTP Basic (`basic`), API key (`token`).

## Operations (25 of 138 shown)

- `getreleasenotes` — `GET /about/release_notes`
- `getversion` — `GET /about/version`
- `postauth` — `POST /auth`: Login and retrieve a JWT Token
- `getapikeysresource` — `GET /auth/api-key`: Get all API-Key
- `postapikeysresource` — `POST /auth/api-key`: Create a new API Key
- `getapikeysinboxresource` — `GET /auth/api-key/inbox/{inbox_id}`: Get all API-Keys for this inbox
- `postapikeysinboxresource` — `POST /auth/api-key/inbox/{inbox_id}`: Create a new API Key on inbox level
- `getapikeyresource` — `GET /auth/api-key/{key}`: Get details of an API-Key
- `deleteapikeyresource` — `DELETE /auth/api-key/{key}`: Delete an API Key
- `patchapikeyresource` — `PATCH /auth/api-key/{key}`: Edit an API-Key
- `postephemeraltokenresource` — `POST /auth/ephemeral`: Create a new ephemeral token
- `postgetjwtresource` — `POST /auth/get_JWT`: Create a new JWT Token
- `postlogoutresource` — `POST /auth/logout`: Revoke the current token, effectively logging out the user
- `postresetpassword` — `POST /auth/reset_password`: Reset the user password
- `posttokenresource` — `POST /auth/token`: Create a new token
- `getconnectionsresource` — `GET /connections`: Get all Connections
- `postconnectionsresource` — `POST /connections`: Create connection
- `getconnectionresource` — `GET /connections/{connection_id}`: Get connection
- `deleteconnectionresource` — `DELETE /connections/{connection_id}`: Delete a connection
- `patchconnectionresource` — `PATCH /connections/{connection_id}`: Update connection
- `getdataretentionresource` — `GET /data_retention_settings`: Get all data retention settings
- `GET /data_retention_settings/{level}/{id}`: Get scoped data retention settings
- `deletedataretentionresource` — `DELETE /data_retention_settings/{level}/{id}`: Delete scoped sampling settings
- `patchdataretentionresource` — `PATCH /data_retention_settings/{level}/{id}`: Update scoped data retention settings
- `postsimpledocumentsresource` — `POST /documents/`: Upload a new document

## Verify

Run `bun test` inside `packages/apisguru-apis-contract-p.fit-1.0-openapi/`.
