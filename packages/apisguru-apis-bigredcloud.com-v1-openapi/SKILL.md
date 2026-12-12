---
name: apisguru-apis-bigredcloud-com-v1-openapi
description: Call the Big Red Cloud API API (version v1, 111 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bigredcloud.com-v1-openapi. Use when a task mentions Big Red Cloud API or operations such as AccountsGet, AnalysisCategoriesGet, BankAccountsGet.
---

# Big Red Cloud API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Big Red Cloud API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bigredcloud.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bigredcloud.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.bigredcloud.com/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 111 shown)

- `AccountsGet` — `GET /v1/accounts`: Returns a list of company's Accounts. Supports OData querying protocol. Filtering is forbidden…
- `AnalysisCategoriesGet` — `GET /v1/analysisCategories`: Returns a list of company's Analysis Categories. Supports OData querying protocol. Filtering is…
- `BankAccountsGet` — `GET /v1/bankAccounts`: Returns a list of company's Bank Account. Supports OData querying protocol. Filtering is…
- `BankAccountsPost` — `POST /v1/bankAccounts`: Creates a new Bank Account.
- `BankAccountsProcessBatch` — `PUT /v1/bankAccounts/batch`: Processes a batch of Bank Accounts.
- `GET /v1/bankAccounts/{id}`: Returns information about a single Bank Account.
- `BankAccountsPut` — `PUT /v1/bankAccounts/{id}`: Updates an existing Bank Account.
- `BankAccountsDelete` — `DELETE /v1/bankAccounts/{id}`: Removes an existing Bank Account.
- `BookTranTypesGet` — `GET /v1/bookTranTypes`: Returns a list of global Book Transactions' Types. Supports OData querying protocol. Filtering is…
- `CashPaymentsGet` — `GET /v1/cashPayments`: Returns a list of company's Cash Payments. Supports OData querying protocol. Filtering is allowed…
- `CashPaymentsPost` — `POST /v1/cashPayments`: Creates a new Cash Payment.
- `CashPaymentsProcessBatch` — `PUT /v1/cashPayments/batch`: Processes a batch of Cash Payments.
- `GET /v1/cashPayments/{id}`: Returns information about a single Cash Payment.
- `CashPaymentsPut` — `PUT /v1/cashPayments/{id}`: Updates an existing Cash Payment.
- `CashPaymentsDelete` — `DELETE /v1/cashPayments/{id}`: Removes an existing Cash Payment.
- `CashReceiptsGet` — `GET /v1/cashReceipts`: Returns a list of company's Cash Receipts. Supports OData querying protocol. Filtering is allowed…
- `CashReceiptsPost` — `POST /v1/cashReceipts`: Creates a new Cash Receipt.
- `CashReceiptsProcessBatch` — `PUT /v1/cashReceipts/batch`: Processes a batch of Cash Receipts.
- `GET /v1/cashReceipts/{id}`: Returns information about a single Cash Receipt.
- `CashReceiptsPut` — `PUT /v1/cashReceipts/{id}`: Updates an existing Cash Receipt.
- `CashReceiptsDelete` — `DELETE /v1/cashReceipts/{id}`: Removes an existing Cash Receipt.
- `CategoryTypesGet` — `GET /v1/categoryTypes`: Returns a list of company's Category Types. Supports OData querying protocol. Filtering is…
- `CompanySettingsGet` — `GET /v1/companySettings`: Returns a list of company settings. Supports OData querying protocol. Filtering is forbidden.
- `CompanySetupConfigGet` — `GET /v1/companySetupConfig`: Returns the company configuration settings.
- `CompanySetupConfigGetCompanyOptions` — `GET /v1/companySetupConfig/getCompanyOptions`: Returns the company option setting.

## Verify

Run `bun test` inside `packages/apisguru-apis-bigredcloud.com-v1-openapi/`.
