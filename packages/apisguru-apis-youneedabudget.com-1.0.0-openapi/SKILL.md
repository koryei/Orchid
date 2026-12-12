---
name: apisguru-apis-youneedabudget-com-1-0-0-openapi
description: Call the YNAB API Endpoints API (version 1.0.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-youneedabudget.com-1.0.0-openapi. Use when a task mentions YNAB API Endpoints or operations such as getBudgets, getBudgetById, getAccounts.
---

# YNAB API Endpoints

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the YNAB API Endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-youneedabudget.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-youneedabudget.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ynab.com/v1`.
4. Authentication: API key (`bearer`).

## Operations (25 of 31 shown)

- `getBudgets` — `GET /budgets`: List budgets
- `getBudgetById` — `GET /budgets/{budget_id}`: Single budget
- `getAccounts` — `GET /budgets/{budget_id}/accounts`: Account list
- `createAccount` — `POST /budgets/{budget_id}/accounts`: Create a new account
- `getAccountById` — `GET /budgets/{budget_id}/accounts/{account_id}`: Single account
- `getTransactionsByAccount` — `GET /budgets/{budget_id}/accounts/{account_id}/transactions`: List account transactions
- `getCategories` — `GET /budgets/{budget_id}/categories`: List categories
- `getCategoryById` — `GET /budgets/{budget_id}/categories/{category_id}`: Single category
- `getTransactionsByCategory` — `GET /budgets/{budget_id}/categories/{category_id}/transactions`: List category transactions
- `getBudgetMonths` — `GET /budgets/{budget_id}/months`: List budget months
- `getBudgetMonth` — `GET /budgets/{budget_id}/months/{month}`: Single budget month
- `getMonthCategoryById` — `GET /budgets/{budget_id}/months/{month}/categories/{category_id}`: Single category for a specific budget month
- `updateMonthCategory` — `PATCH /budgets/{budget_id}/months/{month}/categories/{category_id}`: Update a category for a specific month
- `getPayeeLocations` — `GET /budgets/{budget_id}/payee_locations`: List payee locations
- `getPayeeLocationById` — `GET /budgets/{budget_id}/payee_locations/{payee_location_id}`: Single payee location
- `getPayees` — `GET /budgets/{budget_id}/payees`: List payees
- `getPayeeById` — `GET /budgets/{budget_id}/payees/{payee_id}`: Single payee
- `getPayeeLocationsByPayee` — `GET /budgets/{budget_id}/payees/{payee_id}/payee_locations`: List locations for a payee
- `getTransactionsByPayee` — `GET /budgets/{budget_id}/payees/{payee_id}/transactions`: List payee transactions
- `getScheduledTransactions` — `GET /budgets/{budget_id}/scheduled_transactions`: List scheduled transactions
- `getScheduledTransactionById` — `GET /budgets/{budget_id}/scheduled_transactions/{scheduled_transaction_id}`: Single scheduled transaction
- `getBudgetSettingsById` — `GET /budgets/{budget_id}/settings`: Budget Settings
- `getTransactions` — `GET /budgets/{budget_id}/transactions`: List transactions
- `createTransaction` — `POST /budgets/{budget_id}/transactions`: Create a single transaction or multiple transactions
- `updateTransactions` — `PATCH /budgets/{budget_id}/transactions`: Update multiple transactions

## Verify

Run `bun test` inside `packages/apisguru-apis-youneedabudget.com-1.0.0-openapi/`.
