---
name: apisguru-apis-codat-io-banking-2-1-0-openapi
description: Call the Banking API API (version 2.1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-banking-2.1.0-openapi. Use when a task mentions Banking API or operations such as list-account-balances, list-accounts, get-account.
---

# Banking API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Banking API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-banking-2.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-banking-2.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (8)

- `list-account-balances` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-accountBalances`: List account balances
- `list-accounts` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-accounts`: List accounts
- `get-account` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-accounts/{accountId}`: Get account
- `list-transaction-categories` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories`: List all transaction categories
- `get-transaction-category` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories/{transactionCategoryId}`: Get transaction category
- `list-transactions` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-transactions`: List transactions
- `get-transaction` — `GET /companies/{companyId}/connections/{connectionId}/data/banking-transactions/{transactionId}`: Get bank transaction
- `list-bank-transactions` — `GET /companies/{companyId}/data/banking-transactions`: List banking transactions

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-banking-2.1.0-openapi/`.
