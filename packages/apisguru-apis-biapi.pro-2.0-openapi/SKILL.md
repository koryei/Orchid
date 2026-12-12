---
name: apisguru-apis-biapi-pro-2-0-openapi
description: Call the Budgea API Documentation API (version 2.0, 167 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-biapi.pro-2.0-openapi. Use when a task mentions Budgea API Documentation or operations such as GET /accounttypes, GET /accounttypes/{idaccounttype}, POST /admin/jwt.
---

# Budgea API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Budgea API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-biapi.pro-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-biapi.pro-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//budgea.biapi.pro/2.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 167 shown)

- `GET /account_types`: Get account types
- `GET /account_types/{id_account_type}`: Get an account type
- `POST /admin/jwt`: Generate a jwt manage token
- `POST /auth/init`: Create a new anonymous user
- `POST /auth/jwt`: Generate a user jwt token
- `POST /auth/renew`: Get a new access token given an user id and client credentials
- `POST /auth/token`: Login to API with credentials
- `DELETE /auth/token`: Remove user access
- `POST /auth/token/access`: Transform a temporary code to a accesstoken
- `GET /auth/token/code`: Generate a user temporary token
- `GET /banks`: Get list of connectors
- `POST /banks/categories`: Create bank categories
- `POST /banks/categories/{id_category}`: Edit a bank categories
- `DELETE /banks/categories/{id_category}`: Delete the supplied category
- `GET /banks/{id_bank}`: Get a connector
- `GET /banks/{id_connector}/connections`: Get a subset of idconnection for a given bank. Different selection methode are possible
- `GET /banks/{id_connector}/logos`: Get all links to the files associated with this connector.
- `GET /banks/{id_connector}/logos/main`: Get all links to the files associated with this connector.
- `GET /banks/{id_connector}/logos/thumbnail`: Get all links to the files associated with this connector.
- `GET /banks/{id_connector}/sources`: Get list of connector sources
- `GET /banks/{id_connector}/sources/{id_connector_source}/fields`: Get fields specific to a domain and a source
- `GET /banks/{id_connector}/sources/{id_source}`: Get the connector source
- `GET /categories`: Get all categories
- `POST /categories/keywords`: Add a new keyword associated with a category in the database.
- `DELETE /categories/keywords/{id_keyword}`: Delete a particular key-value pair on a transaction.

## Verify

Run `bun test` inside `packages/apisguru-apis-biapi.pro-2.0-openapi/`.
