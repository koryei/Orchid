---
name: apisguru-apis-youneedabudget-com-1-0-0-openapi
description: Call the YNAB API Endpoints API (version 1.0.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-youneedabudget.com-1.0.0-openapi. Use when a task mentions YNAB API Endpoints or operations such as getBudgets, getBudgetById, getAccounts.
---

# YNAB API Endpoints

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the YNAB API Endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "list my YNAB budgets", "which budget should I use", "show the default budget" → `getBudgets`, `getBudgetById`
- "how much is left in my checking account", "list my accounts" → `getAccounts`, `getAccountById`, `getTransactionsByAccount`
- "what did I spend on groceries", "show my categories", "how much is budgeted for this month" → `getCategories`, `getCategoryById`, `getBudgetMonth`, `getMonthCategoryById`
- "move 50 dollars into the rent category for next month" → `updateMonthCategory`
- "who did I pay recently", "list my payees", "where was this payee" → `getPayees`, `getPayeeById`, `getPayeeLocations`, `getPayeeLocationsByPayee`
- "show my recent transactions", "which transactions are unapproved or uncategorized", "find transactions since January" → `getTransactions`, `getTransactionById`, `getTransactionsByPayee`
- "add a transaction for 12.34 at the coffee shop", "record several transactions at once" → `createTransaction`, `bulkCreateTransactions`
- "fix the memo on this transaction", "change the category of these transactions", "delete that transaction" → `updateTransaction`, `updateTransactions`, `deleteTransaction`
- "pull in transactions from my bank" → `importTransactions`
- "what is scheduled next month" → `getScheduledTransactions`, `getScheduledTransactionById`
- "what is my date and currency format", "who am I logged in as" → `getBudgetSettingsById`, `getUser`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-youneedabudget.com-1.0.0-openapi/src/client.ts`. Build one with `createClient({ accessToken })` or `new OrchidClient({ accessToken })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-youneedabudget.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `https://api.ynab.com/v1`.
4. Authentication: API key (`bearer`). Pass a personal access token or an OAuth token as `accessToken`.

```ts
const ynab = createClient({ accessToken: process.env.YNAB_TOKEN });
const { data } = await ynab.getBudgetMonth({ budget_id: "last-used", month: "current" });
console.log(data.month.to_be_budgeted);
```

## Things to know

- Every response is wrapped in `data`.
- Money is in **milliunits**, thousandths of a currency unit (`-12340` is -12.34).
- `budget_id` accepts `last-used` or `default`, and `month` accepts an ISO date like `2016-12-01` or `current`.
- Pass `last_knowledge_of_server` to get only what changed since your last call.

## Operations (31)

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
- `bulkCreateTransactions` — `POST /budgets/{budget_id}/transactions/bulk`: Bulk create transactions
- `importTransactions` — `POST /budgets/{budget_id}/transactions/import`: Import transactions
- `getTransactionById` — `GET /budgets/{budget_id}/transactions/{transaction_id}`: Single transaction
- `updateTransaction` — `PUT /budgets/{budget_id}/transactions/{transaction_id}`: Updates an existing transaction
- `deleteTransaction` — `DELETE /budgets/{budget_id}/transactions/{transaction_id}`: Deletes an existing transaction
- `getUser` — `GET /user`: User info

## Verify

Run `bun test` inside `packages/apisguru-apis-youneedabudget.com-1.0.0-openapi/`.
