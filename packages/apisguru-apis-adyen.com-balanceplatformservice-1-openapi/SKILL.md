---
name: apisguru-apis-adyen-com-balanceplatformservice-1-openapi
description: Call the Configuration API API (version 1, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-balanceplatformservice-1-openapi. Use when a task mentions Configuration API or operations such as post-accountHolders, get-accountHolders-id, patch-accountHolders-id.
---

# Configuration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Configuration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-balanceplatformservice-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-balanceplatformservice-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://balanceplatform-api-test.adyen.com/bcl/v1`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (25 of 34 shown)

- `post-accountHolders` — `POST /accountHolders`: Create an account holder
- `get-accountHolders-id` — `GET /accountHolders/{id}`: Get an account holder
- `patch-accountHolders-id` — `PATCH /accountHolders/{id}`: Update an account holder
- `get-accountHolders-id-balanceAccounts` — `GET /accountHolders/{id}/balanceAccounts`: Get all balance accounts of an account holder
- `post-balanceAccounts` — `POST /balanceAccounts`: Create a balance account
- `get-balanceAccounts-id` — `GET /balanceAccounts/{id}`: Get a balance account
- `patch-balanceAccounts-id` — `PATCH /balanceAccounts/{id}`: Update a balance account
- `get-balanceAccounts-id-paymentInstruments` — `GET /balanceAccounts/{id}/paymentInstruments`: Get all payment instruments for a balance account
- `get-balancePlatforms-id` — `GET /balancePlatforms/{id}`: Get a balance platform
- `get-balancePlatforms-id-accountHolders` — `GET /balancePlatforms/{id}/accountHolders`: Get all account holders under a balance platform
- `post-documents` — `POST /documents`: Upload a document for verification checks
- `get-documents-id` — `GET /documents/{id}`: Get a document
- `delete-documents-id` — `DELETE /documents/{id}`: Delete a document
- `patch-documents-id` — `PATCH /documents/{id}`: Update a document
- `post-legalEntities` — `POST /legalEntities`: Create a legal entity
- `get-legalEntities-id` — `GET /legalEntities/{id}`: Get a legal entity
- `patch-legalEntities-id` — `PATCH /legalEntities/{id}`: Update a legal entity
- `post-paymentInstrumentGroups` — `POST /paymentInstrumentGroups`: Create a payment instrument group
- `get-paymentInstrumentGroups-id` — `GET /paymentInstrumentGroups/{id}`: Get a payment instrument group
- `get-paymentInstrumentGroups-id-transactionRules` — `GET /paymentInstrumentGroups/{id}/transactionRules`: Get all transaction rules for a payment instrument group
- `post-paymentInstruments` — `POST /paymentInstruments`: Create a payment instrument
- `get-paymentInstruments-id` — `GET /paymentInstruments/{id}`: Get a payment instrument
- `patch-paymentInstruments-id` — `PATCH /paymentInstruments/{id}`: Update a payment instrument
- `get-paymentInstruments-id-reveal` — `GET /paymentInstruments/{id}/reveal`: Get the PAN of a payment instrument
- `get-paymentInstruments-id-transactionRules` — `GET /paymentInstruments/{id}/transactionRules`: Get all transaction rules for a payment instrument

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-balanceplatformservice-1-openapi/`.
