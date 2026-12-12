---
name: apisguru-apis-ix-api-net-2-1-0-openapi
description: Call the IX-API API (version 2.1.0, 78 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ix-api.net-2.1.0-openapi. Use when a task mentions IX-API or operations such as accountslist, accountscreate, accountsread.
---

# IX-API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IX-API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ix-api.net-2.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ix-api.net-2.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v2`.
4. Authentication: HTTP Bearer (`Bearer`).

## Operations (25 of 78 shown)

- `accountslist` — `GET /accounts`: Retrieve a list of Accounts.
- `accountscreate` — `POST /accounts`: Create a new account.
- `accountsread` — `GET /accounts/{id}`: Get a single account.
- `accountsupdate` — `PUT /accounts/{id}`: Update the entire account.
- `accountsdestroy` — `DELETE /accounts/{id}`: Accounts can be deleted, when all services and configs are decommissioned or the account is not…
- `accountspartialupdate` — `PATCH /accounts/{id}`: Update parts of an account.
- `authtokenrefresh` — `POST /auth/refresh`: Reauthenticate the API user, issue a new accesstoken and refreshtoken pair by providing the…
- `authtokencreate` — `POST /auth/token`: Authenticate an API user identified by apikey and apisecret.
- `connectionslist` — `GET /connections`: List all connections.
- `connectionsread` — `GET /connections/{id}`: Read a connection.
- `contactslist` — `GET /contacts`: List available contacts managed by the authorized account.
- `contactscreate` — `POST /contacts`: Create a new contact.
- `contactsread` — `GET /contacts/{id}`: Get a contact by it's id
- `contactsupdate` — `PUT /contacts/{id}`: Update a contact
- `contactsdestroy` — `DELETE /contacts/{id}`: Remove a contact.
- `contactspartialupdate` — `PATCH /contacts/{id}`: Update parts of a contact
- `deviceslist` — `GET /devices`: List available devices
- `devicesread` — `GET /devices/{id}`: Get a specific device identified by id
- `facilitieslist` — `GET /facilities`: Get a (filtered) list of facilities.
- `facilitiesread` — `GET /facilities/{id}`: Retrieve a facility by id
- `apihealthread` — `GET /health`: Get the IX-API service health status.
- `apiimplementationread` — `GET /implementation`: Get the API implementation details.
- `ipslist` — `GET /ips`: List all ip addresses (and prefixes).
- `ipscreate` — `POST /ips`: Add an ip host address or network prefix.
- `ipsread` — `GET /ips/{id}`: Get a single ip addresses by it's id.

## Verify

Run `bun test` inside `packages/apisguru-apis-ix-api.net-2.1.0-openapi/`.
