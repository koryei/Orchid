---
name: apisguru-apis-adyen-com-accountservice-6-openapi
description: Call the Account API API (version 6, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-accountservice-6-openapi. Use when a task mentions Account API or operations such as post-checkAccountHolder, post-closeAccount, post-closeAccountHolder.
---

# Account API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-accountservice-6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-accountservice-6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cal-test.adyen.com/cal/services/Account/v6`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (20)

- `post-checkAccountHolder` — `POST /checkAccountHolder`: Trigger verification
- `post-closeAccount` — `POST /closeAccount`: Close an account
- `post-closeAccountHolder` — `POST /closeAccountHolder`: Close an account holder
- `post-closeStores` — `POST /closeStores`: Close stores
- `post-createAccount` — `POST /createAccount`: Create an account
- `post-createAccountHolder` — `POST /createAccountHolder`: Create an account holder
- `post-deleteBankAccounts` — `POST /deleteBankAccounts`: Delete bank accounts
- `post-deleteLegalArrangements` — `POST /deleteLegalArrangements`: Delete legal arrangements
- `post-deletePayoutMethods` — `POST /deletePayoutMethods`: Delete payout methods
- `post-deleteShareholders` — `POST /deleteShareholders`: Delete shareholders
- `post-deleteSignatories` — `POST /deleteSignatories`: Delete signatories
- `post-getAccountHolder` — `POST /getAccountHolder`: Get an account holder
- `post-getTaxForm` — `POST /getTaxForm`: Get a tax form
- `post-getUploadedDocuments` — `POST /getUploadedDocuments`: Get documents
- `post-suspendAccountHolder` — `POST /suspendAccountHolder`: Suspend an account holder
- `post-unSuspendAccountHolder` — `POST /unSuspendAccountHolder`: Unsuspend an account holder
- `post-updateAccount` — `POST /updateAccount`: Update an account
- `post-updateAccountHolder` — `POST /updateAccountHolder`: Update an account holder
- `post-updateAccountHolderState` — `POST /updateAccountHolderState`: Update payout or processing state
- `post-uploadDocument` — `POST /uploadDocument`: Upload a document

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-accountservice-6-openapi/`.
