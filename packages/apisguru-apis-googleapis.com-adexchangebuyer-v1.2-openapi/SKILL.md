---
name: apisguru-apis-googleapis-com-adexchangebuyer-v1-2-openapi
description: Call the Ad Exchange Buyer API API (version v1.2, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-adexchangebuyer-v1.2-openapi. Use when a task mentions Ad Exchange Buyer API or operations such as adexchangebuyer.accounts.list, adexchangebuyer.accounts.get, adexchangebuyer.accounts.update.
---

# Ad Exchange Buyer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ad Exchange Buyer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-adexchangebuyer-v1.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-adexchangebuyer-v1.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/adexchangebuyer/v1.2`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `adexchangebuyer.accounts.list` — `GET /accounts`: Retrieves the authenticated user's list of accounts.
- `adexchangebuyer.accounts.get` — `GET /accounts/{id}`: Gets one account by ID.
- `adexchangebuyer.accounts.update` — `PUT /accounts/{id}`: Updates an existing account.
- `adexchangebuyer.accounts.patch` — `PATCH /accounts/{id}`: Updates an existing account.
- `adexchangebuyer.creatives.list` — `GET /creatives`: Retrieves a list of the authenticated user's active creatives.
- `adexchangebuyer.creatives.insert` — `POST /creatives`: Submit a new creative.
- `adexchangebuyer.creatives.get` — `GET /creatives/{accountId}/{buyerCreativeId}`: Gets the status for a single creative.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-adexchangebuyer-v1.2-openapi/`.
