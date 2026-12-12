---
name: apisguru-apis-codat-io-bank-feeds-2-1-0-openapi
description: Call the Bank Feeds API API (version 2.1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-bank-feeds-2.1.0-openapi. Use when a task mentions Bank Feeds API or operations such as get-bank-feeds, create-bank-feed, update-bank-feed.
---

# Bank Feeds API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bank Feeds API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-bank-feeds-2.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-bank-feeds-2.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (6)

- `get-bank-feeds` — `GET /companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts`: List bank feed bank accounts
- `create-bank-feed` — `PUT /companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts`: Create bank feed bank accounts
- `update-bank-feed` — `PATCH /companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts/{accountId}`: Update bank feed bank account
- `list-bank-account-transactions` — `GET /companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}/bankTransactions`: List bank transactions for bank account
- `get-create-bank-account-model` — `GET /companies/{companyId}/connections/{connectionId}/options/bankAccounts/{accountId}/bankTransactions`: List push options for bank account bank transactions
- `create-bank-transactions` — `POST /companies/{companyId}/connections/{connectionId}/push/bankAccounts/{accountId}/bankTransactions`: Create bank transactions

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-bank-feeds-2.1.0-openapi/`.
