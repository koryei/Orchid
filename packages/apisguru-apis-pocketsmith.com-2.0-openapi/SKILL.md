---
name: apisguru-apis-pocketsmith-com-2-0-openapi
description: Call the PocketSmith API (version 2.0, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pocketsmith.com-2.0-openapi. Use when a task mentions PocketSmith or operations such as GET /accounts/{id}, PUT /accounts/{id}, DELETE /accounts/{id}.
---

# PocketSmith

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PocketSmith API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pocketsmith.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pocketsmith.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.pocketsmith.com/v2`.
4. Authentication: API key (`developerKey`), OAuth 2.0 (`oauth2`).

## Operations (25 of 56 shown)

- `GET /accounts/{id}`: Get account
- `PUT /accounts/{id}`: Update account
- `DELETE /accounts/{id}`: Delete account
- `GET /accounts/{id}/transactions`: List transactions in account
- `GET /attachments/{id}`: Get attachment
- `PUT /attachments/{id}`: Update attachment
- `DELETE /attachments/{id}`: Delete attachment
- `GET /categories/{id}`: Get category
- `PUT /categories/{id}`: Update category
- `DELETE /categories/{id}`: Delete category
- `POST /categories/{id}/category_rules`: Create category rule in category
- `GET /categories/{id}/transactions`: List transactions in categories
- `GET /currencies`: List currencies
- `GET /currencies/{id}`: Get currency
- `GET /events/{id}`: Get event
- `PUT /events/{id}`: Update event
- `DELETE /events/{id}`: Delete event
- `GET /institutions/{id}`: Get institution
- `PUT /institutions/{id}`: Update institution
- `DELETE /institutions/{id}`: Delete institution
- `GET /institutions/{id}/accounts`: List accounts in institution
- `GET /me`: Get the authorised user
- `GET /scenarios/{id}/events`: List events in scenario.
- `POST /scenarios/{id}/events`: Create event in scenario
- `GET /time_zones`: List time zones

## Verify

Run `bun test` inside `packages/apisguru-apis-pocketsmith.com-2.0-openapi/`.
