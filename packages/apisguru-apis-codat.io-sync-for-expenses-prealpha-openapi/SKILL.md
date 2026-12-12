---
name: apisguru-apis-codat-io-sync-for-expenses-prealpha-openapi
description: Call the Codat Expense API API (version prealpha, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-sync-for-expenses-prealpha-openapi. Use when a task mentions Codat Expense API or operations such as get-company-configuration, save-company-configuration, create-partner-expense-connection.
---

# Codat Expense API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Codat Expense API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-sync-for-expenses-prealpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-sync-for-expenses-prealpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (13)

- `get-company-configuration` — `GET /companies/{companyId}/sync/expenses/config`: Get company configuration
- `save-company-configuration` — `POST /companies/{companyId}/sync/expenses/config`: Set company configuration
- `create-partner-expense-connection` — `POST /companies/{companyId}/sync/expenses/connections/partnerExpense`: Create Partner Expense connection
- `create-expense-dataset` — `POST /companies/{companyId}/sync/expenses/data/expense-transactions`: Create expense-transactions
- `get-mapping-options` — `GET /companies/{companyId}/sync/expenses/mappingOptions`: Mapping options
- `intiate-sync` — `POST /companies/{companyId}/sync/expenses/syncs`: Initiate sync
- `get-last-successful-sync` — `GET /companies/{companyId}/sync/expenses/syncs/lastSuccessful/status`: Last successful sync
- `get-latest-sync` — `GET /companies/{companyId}/sync/expenses/syncs/latest/status`: Latest sync status
- `list-syncs` — `GET /companies/{companyId}/sync/expenses/syncs/list/status`: List sync statuses
- `get-sync-by-id` — `GET /companies/{companyId}/sync/expenses/syncs/{syncId}/status`: Get Sync status
- `list-sync-transactions` — `GET /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions`: Get Sync transactions
- `get-sync-transaction` — `GET /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}`: Get Sync Transaction
- `upload-attachment` — `POST /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}/attachments`: Upload attachment

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-sync-for-expenses-prealpha-openapi/`.
