---
name: apisguru-apis-amazonaws-com-managedblockchain-query-2023-0-805b8
description: Call the Amazon Managed Blockchain Query API (version 2023-05-04, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-managedblockchain-query-2023-05-04-openapi. Use when a task mentions Amazon Managed Blockchain Query or operations such as BatchGetTokenBalance, GetTokenBalance, GetTransaction.
---

# Amazon Managed Blockchain Query

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Managed Blockchain Query API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-managedblockchain-query-2023-05-04-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-managedblockchain-query-2023-05-04-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://managedblockchain-query.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `BatchGetTokenBalance` — `POST /batch-get-token-balance`: Gets the token balance for a batch of tokens by using the GetTokenBalance action for every token…
- `GetTokenBalance` — `POST /get-token-balance`: Gets the balance of a specific token, including native tokens, for a given address (wallet or…
- `GetTransaction` — `POST /get-transaction`: Get the details of a transaction.
- `ListTokenBalances` — `POST /list-token-balances`: This action returns the following for a given a blockchain network: Lists all token balances owned…
- `ListTransactionEvents` — `POST /list-transaction-events`: An array of TransactionEvent objects.
- `ListTransactions` — `POST /list-transactions`: Lists all of the transactions on a given wallet address or to a specific contract.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-managedblockchain-query-2023-05-04-openapi/`.
