---
name: apisguru-apis-vtex-local-customer-credit-api-1-0-openapi
description: Call the Customer Credit API API (version 1.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-customer-credit-api-1.0-openapi. Use when a task mentions Customer Credit API or operations such as Searchallaccounts, OpenanAccount, OpenorChangeAccount.
---

# Customer Credit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Customer Credit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-customer-credit-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-customer-credit-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 26 shown)

- `Searchallaccounts` — `GET /api/creditcontrol/accounts`: Search all accounts
- `OpenanAccount` — `POST /api/creditcontrol/accounts`: Open an Account
- `OpenorChangeAccount` — `PUT /api/creditcontrol/accounts/{accountId}`: Open or Change Account
- `RetrieveaAccountbyId` — `GET /api/creditcontrol/accounts/{creditAccountId}`: Retrieve an Account by Id
- `Updateemailanddescriptionofaaccount` — `PUT /api/creditcontrol/accounts/{creditAccountId}`: Update email and description of a account
- `CloseanAccount` — `DELETE /api/creditcontrol/accounts/{creditAccountId}`: Close an Account
- `ChangecreditlimitofanAccount` — `PUT /api/creditcontrol/accounts/{creditAccountId}/creditlimit`: Change credit limit of an Account
- `AddanaccountHolder` — `POST /api/creditcontrol/accounts/{creditAccountId}/holders`: Add an account Holder
- `Deleteanaccountholder` — `DELETE /api/creditcontrol/accounts/{creditAccountId}/holders/{holderId}`: Delete an account holder
- `SearchallinvoicesofaAccount` — `GET /api/creditcontrol/accounts/{creditAccountId}/invoices`: Retrieve invoice by creditAccountId
- `RetrieveInvoicebyId` — `GET /api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}`: Retrieve Invoice by Id
- `ChangeInvoice` — `PUT /api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}`: Change Invoice
- `CancelInvoice` — `DELETE /api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}`: Cancel Invoice
- `MarkaninvoiceasPaid` — `POST /api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/payments`: Mark an invoice as Paid
- `Postponeaninvoice` — `PUT /api/creditcontrol/accounts/{creditAccountId}/invoices/{invoiceId}/postponement`: Postpone an invoice
- `Accountstatements` — `GET /api/creditcontrol/accounts/{creditAccountId}/statements`: Account statements
- `Decreasebalanceofanaccount` — `PUT /api/creditcontrol/accounts/{creditAccountId}/statements/{statementId}`: Decrease balance of an account
- `Changetoleranceofanaccount` — `PUT /api/creditcontrol/accounts/{creditAccountId}/tolerance`: Change tolerance of an account
- `CreateaPreAuthorization` — `POST /api/creditcontrol/accounts/{creditAccountId}/transaction`: Create a Pre Authorization
- `CreateaPreAuthorization(usingid)` — `PUT /api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}`: Create a Pre Authorization (using id)
- `CancelaPreAuthorization` — `DELETE /api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}`: Cancel a Pre Authorization
- `PartialorTotalRefundaSettlement` — `POST /api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/refunds`: Partial or Total Refund a Settlement
- `CreateorUpdateSettlement` — `PUT /api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/settlement`: Create or Update Settlement
- `Searchallinvoices` — `GET /api/creditcontrol/invoices`: Search all invoices
- `Retrievestoreconfiguration` — `GET /api/creditcontrol/storeconfig`: Retrieve store configuration

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-customer-credit-api-1.0-openapi/`.
