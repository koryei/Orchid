---
name: apisguru-apis-fire-com-1-0-openapi
description: Call the Fire Financial Services Business API API (version 1.0, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fire.com-1.0-openapi. Use when a task mentions Fire Financial Services Business API or operations such as getAccounts, addAccount, getAccountById.
---

# Fire Financial Services Business API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fire Financial Services Business API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fire.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fire.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fire.com/business`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (25 of 42 shown)

- `getAccounts` — `GET /v1/accounts`: List all fire.com Accounts
- `addAccount` — `POST /v1/accounts`: Add a new account
- `getAccountById` — `GET /v1/accounts/{ican}`: Retrieve the details of a fire.com Account
- `getTransactionsByAccountIdv1` — `GET /v1/accounts/{ican}/transactions`: List transactions for an account (v1)
- `getTransactionsByAccountIdFiltered` — `GET /v1/accounts/{ican}/transactions/filter`: Filtered list of transactions for an account (v1)
- `createApiApplication` — `POST /v1/apps`: Create a new API Application
- `authenticate` — `POST /v1/apps/accesstokens`: Authenticate with the API.
- `getListOfAspsps` — `GET /v1/aspsps`: Get list of ASPSPs / Banks
- `getBatches` — `GET /v1/batches`: List batches
- `createBatchPayment` — `POST /v1/batches`: Create a new batch of payments
- `getDetailsSingleBatch` — `GET /v1/batches/{batchUuid}`: Get details of a single Batch
- `submitBatch` — `PUT /v1/batches/{batchUuid}`: Submit a batch for approval
- `cancelBatchPayment` — `DELETE /v1/batches/{batchUuid}`: Cancel a batch
- `getListofApproversForBatch` — `GET /v1/batches/{batchUuid}/approvals`: List Approvers for a Batch
- `getItemsBatchBankTransfer` — `GET /v1/batches/{batchUuid}/banktransfers`: List items in a Batch (Bank Transfers)
- `addBankTransferBatchPayment` — `POST /v1/batches/{batchUuid}/banktransfers`: Add a bank transfer payment to the batch.
- `deleteBankTransferBatchPayment` — `DELETE /v1/batches/{batchUuid}/banktransfers/{itemUuid}`: Remove a Payment from the Batch (Bank Transfers)
- `getItemsBatchInternalTrasnfer` — `GET /v1/batches/{batchUuid}/internaltransfers`: List items in a Batch (Internal Transfers)
- `addInternalTransferBatchPayment` — `POST /v1/batches/{batchUuid}/internaltransfers`: Add an internal transfer payment to the batch
- `deleteInternalTransferBatchPayment` — `DELETE /v1/batches/{batchUuid}/internaltransfers/{itemUuid}`: Remove a Payment from the Batch (Internal Transfer)
- `getListofCards` — `GET /v1/cards`: View List of Cards.
- `createNewCard` — `POST /v1/cards`: Create a new debit card.
- `blockCard` — `POST /v1/cards/{cardId}/block`: Block a card
- `getListofCardTransactions` — `GET /v1/cards/{cardId}/transactions`: List Card Transactions.
- `unblockCard` — `POST /v1/cards/{cardId}/unblock`: Unblock a card

## Verify

Run `bun test` inside `packages/apisguru-apis-fire.com-1.0-openapi/`.
