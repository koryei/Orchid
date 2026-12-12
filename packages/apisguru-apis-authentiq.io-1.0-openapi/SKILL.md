---
name: apisguru-apis-authentiq-io-1-0-openapi
description: Call the Authentiq Connect API API (version 1.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-authentiq.io-1.0-openapi. Use when a task mentions Authentiq Connect API or operations such as authorize, client, createClient.
---

# Authentiq Connect API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Authentiq Connect API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-authentiq.io-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-authentiq.io-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://connect.authentiq.io`.
4. Authentication: API key (`clientregistrationtoken`), OAuth 2.0 (`clientsecret`), OAuth 2.0 (`oauthcode`), OAuth 2.0 (`oauthimplicit`), OAuth 2.0 (`userjwt`).

## Operations (9)

- `authorize` — `GET /authorize`: Authenticate a user
- `client` — `GET /client`: List clients
- `createClient` — `POST /client`: Register a client
- `getClient` — `GET /client/{client_id}`: View a client
- `updateClient` — `PUT /client/{client_id}`: Update a client
- `clientClientid` — `DELETE /client/{client_id}`: Delete a client
- `token` — `POST /token`: Obtain an ID Token
- `userInfo` — `GET /userinfo`: Retrieve a user profile
- `authorizeIframe` — `GET /{client_id}/iframe`: Include a session iframe

## Verify

Run `bun test` inside `packages/apisguru-apis-authentiq.io-1.0-openapi/`.
