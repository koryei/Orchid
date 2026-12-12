---
name: apisguru-apis-adyen-com-fundservice-5-openapi
description: Call the Fund API API (version 5, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-fundservice-5-openapi. Use when a task mentions Fund API or operations such as post-accountHolderBalance, post-accountHolderTransactionList, post-debitAccountHolder.
---

# Fund API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fund API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-fundservice-5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-fundservice-5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cal-test.adyen.com/cal/services/Fund/v5`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (8)

- `post-accountHolderBalance` — `POST /accountHolderBalance`: Get the balances of an account holder
- `post-accountHolderTransactionList` — `POST /accountHolderTransactionList`: Get a list of transactions
- `post-debitAccountHolder` — `POST /debitAccountHolder`: Send a direct debit request
- `post-payoutAccountHolder` — `POST /payoutAccountHolder`: Pay out from an account to the account holder
- `post-refundFundsTransfer` — `POST /refundFundsTransfer`: Refund a funds transfer
- `post-refundNotPaidOutTransfers` — `POST /refundNotPaidOutTransfers`: Refund all transactions of an account since the most recent payout
- `post-setupBeneficiary` — `POST /setupBeneficiary`: Designate a beneficiary account and transfer the benefactor's current balance
- `post-transferFunds` — `POST /transferFunds`: Transfer funds between platform accounts

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-fundservice-5-openapi/`.
