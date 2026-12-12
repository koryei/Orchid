---
name: apisguru-apis-adyen-com-accountservice-4-openapi
description: Call the Account API API (version 4, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-accountservice-4-openapi. Use when a task mentions Account API or operations such as post-closeAccount, post-closeAccountHolder, post-createAccount.
---

# Account API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-accountservice-4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-accountservice-4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cal-test.adyen.com/cal/services/Account/v4`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (17)

- `post-closeAccount` — `POST /closeAccount`: Close an account
- `post-closeAccountHolder` — `POST /closeAccountHolder`: Close an account holder
- `post-createAccount` — `POST /createAccount`: Create an account
- `post-createAccountHolder` — `POST /createAccountHolder`: Create an account holder
- `post-deleteBankAccounts` — `POST /deleteBankAccounts`: Delete bank accounts
- `post-deleteLegalArrangements` — `POST /deleteLegalArrangements`: Delete legal arrangements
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

Run `bun test` inside `packages/apisguru-apis-adyen.com-accountservice-4-openapi/`.
