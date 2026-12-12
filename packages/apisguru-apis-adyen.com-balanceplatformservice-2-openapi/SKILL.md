---
name: apisguru-apis-adyen-com-balanceplatformservice-2-openapi
description: Call the Configuration API API (version 2, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-balanceplatformservice-2-openapi. Use when a task mentions Configuration API or operations such as post-accountHolders, get-accountHolders-id, patch-accountHolders-id.
---

# Configuration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Configuration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://balanceplatform-api-test.adyen.com/bcl/v2`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`), API key (`clientKey`).

## Operations (25 of 42 shown)

- `post-accountHolders` — `POST /accountHolders`: Create an account holder
- `get-accountHolders-id` — `GET /accountHolders/{id}`: Get an account holder
- `patch-accountHolders-id` — `PATCH /accountHolders/{id}`: Update an account holder
- `get-accountHolders-id-balanceAccounts` — `GET /accountHolders/{id}/balanceAccounts`: Get all balance accounts of an account holder
- `get-accountHolders-id-taxForms` — `GET /accountHolders/{id}/taxForms`: Get a tax form
- `post-balanceAccounts` — `POST /balanceAccounts`: Create a balance account
- `get-balanceAccounts-balanceAccountId-sweeps` — `GET /balanceAccounts/{balanceAccountId}/sweeps`: Get all sweeps for a balance account
- `post-balanceAccounts-balanceAccountId-sweeps` — `POST /balanceAccounts/{balanceAccountId}/sweeps`: Create a sweep
- `get-balanceAccounts-balanceAccountId-sweeps-sweepId` — `GET /balanceAccounts/{balanceAccountId}/sweeps/{sweepId}`: Get a sweep
- `delete-balanceAccounts-balanceAccountId-sweeps-sweepId` — `DELETE /balanceAccounts/{balanceAccountId}/sweeps/{sweepId}`: Delete a sweep
- `patch-balanceAccounts-balanceAccountId-sweeps-sweepId` — `PATCH /balanceAccounts/{balanceAccountId}/sweeps/{sweepId}`: Update a sweep
- `get-balanceAccounts-id` — `GET /balanceAccounts/{id}`: Get a balance account
- `patch-balanceAccounts-id` — `PATCH /balanceAccounts/{id}`: Update a balance account
- `get-balanceAccounts-id-paymentInstruments` — `GET /balanceAccounts/{id}/paymentInstruments`: Get payment instruments linked to a balance account
- `get-balancePlatforms-id` — `GET /balancePlatforms/{id}`: Get a balance platform
- `get-balancePlatforms-id-accountHolders` — `GET /balancePlatforms/{id}/accountHolders`: Get all account holders under a balance platform
- `get-cardorders` — `GET /cardorders`: Get a list of card orders
- `get-cardorders-id-items` — `GET /cardorders/{id}/items`: Get card order items
- `get-grantAccounts-id` — `GET /grantAccounts/{id}`: Get a grant account
- `get-grantOffers` — `GET /grantOffers`: Get all available grant offers
- `get-grantOffers-grantOfferId` — `GET /grantOffers/{grantOfferId}`: Get a grant offer
- `get-networkTokens-networkTokenId` — `GET /networkTokens/{networkTokenId}`: Get a network token
- `patch-networkTokens-networkTokenId` — `PATCH /networkTokens/{networkTokenId}`: Update a network token
- `post-paymentInstrumentGroups` — `POST /paymentInstrumentGroups`: Create a payment instrument group
- `get-paymentInstrumentGroups-id` — `GET /paymentInstrumentGroups/{id}`: Get a payment instrument group

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/`.
