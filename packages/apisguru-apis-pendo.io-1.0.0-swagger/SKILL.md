---
name: apisguru-apis-pendo-io-1-0-0-swagger
description: Call the Pendo Feedback API API (version 1.0.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pendo.io-1.0.0-swagger. Use when a task mentions Pendo Feedback API or operations such as GET /accounts, GET /accounts/{id}, PUT /accounts/{id}.
---

# Pendo Feedback API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pendo Feedback API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pendo.io-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pendo.io-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.feedback.eu.pendo.io`.
4. Authentication: API key (`userApiKeyqueryparameter`), API key (`userApiKeyrequestheader`).

## Operations (25 of 31 shown)

- `GET /accounts`: Query accounts
- `GET /accounts/{id}`: Get an Account
- `PUT /accounts/{id}`: Update an Account
- `DELETE /accounts/{id}`: Delete an Account
- `GET /accounts/{id}/tags`: Get custom Account tags
- `POST /accounts/{id}/tags`: Overwrite current custom Account tags with the given tags
- `DELETE /accounts/{id}/tags`: Delete custom Account tags
- `GET /comments`: fetch Comment records
- `GET /features`: Query features
- `GET /features/{id}`: Get a Feature by ID
- `GET /features/{id}/tags`: Get custom Feature tags
- `POST /features/{id}/tags`: Overwrite current custom Feature tags with the given tags
- `DELETE /features/{id}/tags`: Delete custom Feature tags
- `GET /health-check/ping`: Health check for API
- `POST /hooks`: Subscribe to webhooks
- `POST /hooks/unsubscribe`: Unsubscribe from webhooks
- `GET /search`: Search features
- `GET /users`: fetch User records
- `POST /users`: Ping to create or update an EndUser and Account in one call
- `POST /users/invite_end_user`: Invite an EndUser (customer)
- `POST /users/invite_vendor_user`: Invite a VendorUser (Team member)
- `GET /users/search`: Find a User with a query
- `GET /users/{id}`: Get a User record
- `PUT /users/{id}`: Update a User
- `DELETE /users/{id}`: Delete a User

## Verify

Run `bun test` inside `packages/apisguru-apis-pendo.io-1.0.0-swagger/`.
