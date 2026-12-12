---
name: apisguru-apis-nordigen-com-2-0-v2-openapi
description: Call the Nordigen Account Information Services API API (version 2.0 (v2), 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nordigen.com-2.0-v2-openapi. Use when a task mentions Nordigen Account Information Services API or operations such as retrieve account transactions v2, retrieve account metadata, retrieve account balances v2.
---

# Nordigen Account Information Services API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Nordigen Account Information Services API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nordigen.com-2.0-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nordigen.com-2.0-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ob.nordigen.com`.
4. Authentication: HTTP Bearer (`jwtAuth`).

## Operations (25 of 29 shown)

- `retrieve account transactions v2` — `GET /api/v2/accounts/premium/{id}/transactions/`: Access account premium transactions.
- `retrieve account metadata` — `GET /api/v2/accounts/{id}/`: Access account metadata.
- `retrieve account balances v2` — `GET /api/v2/accounts/{id}/balances/`: Access account balances.
- `retrieve account details v2` — `GET /api/v2/accounts/{id}/details/`: Access account details.
- `retrieve account transactions v22` — `GET /api/v2/accounts/{id}/transactions/`: Access account transactions.
- `retrieve all EUAs for an end user v2` — `GET /api/v2/agreements/enduser/`: API endpoints related to end-user agreements.
- `create EUA v2` — `POST /api/v2/agreements/enduser/`: API endpoints related to end-user agreements.
- `retrieve EUA by id v2` — `GET /api/v2/agreements/enduser/{id}/`: Retrieve end user agreement by ID
- `delete EUA by id v2` — `DELETE /api/v2/agreements/enduser/{id}/`: Delete an end user agreement
- `accept EUA` — `PUT /api/v2/agreements/enduser/{id}/accept/`: Accept an end-user agreement via the API
- `retrieve all supported Institutions in a given country` — `GET /api/v2/institutions/`: List all available institutions
- `retrieve institution` — `GET /api/v2/institutions/{id}/`: Get details about a specific Institution
- `list payments` — `GET /api/v2/payments/`: Retrieve all payments belonging to the company
- `create payment` — `POST /api/v2/payments/`: Create payment
- `retrieve all payment creditor accounts` — `GET /api/v2/payments/account/`: Retrieve all payment creditor accounts
- `paymentscreditorslist` — `GET /api/v2/payments/creditors/`: API endpoints related to creditor accounts.
- `paymentscreditorscreate` — `POST /api/v2/payments/creditors/`: API endpoints related to creditor accounts.
- `paymentscreditorsretrieve` — `GET /api/v2/payments/creditors/{id}/`: API endpoints related to creditor accounts.
- `paymentscreditorsdestroy` — `DELETE /api/v2/payments/creditors/{id}/`: API endpoints related to creditor accounts.
- `list minimum required fields for institution` — `GET /api/v2/payments/fields/{institution_id}/`: List minimum required fields for institution
- `retrieve payment` — `GET /api/v2/payments/{id}/`: Retrieve payment
- `delete periodic payment` — `DELETE /api/v2/payments/{id}/`: Delete periodic payment
- `paymentssubmitcreate` — `POST /api/v2/payments/{id}/submit/`: Initiate the payment on bank's side.
- `retrieve all requisitions` — `GET /api/v2/requisitions/`: Retrieve all requisitions belonging to the company
- `requisition created` — `POST /api/v2/requisitions/`: Create a new requisition

## Verify

Run `bun test` inside `packages/apisguru-apis-nordigen.com-2.0-v2-openapi/`.
