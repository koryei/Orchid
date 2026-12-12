---
name: apisguru-apis-codat-io-accounting-2-1-0-openapi
description: Call the Accounting API API (version 2.1.0, 127 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-accounting-2.1.0-openapi. Use when a task mentions Accounting API or operations such as list-account-transactions, get-account-transaction, list-bank-accounts.
---

# Accounting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Accounting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-accounting-2.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-accounting-2.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (25 of 127 shown)

- `list-account-transactions` — `GET /companies/{companyId}/connections/{connectionId}/data/accountTransactions`: List account transactions
- `get-account-transaction` — `GET /companies/{companyId}/connections/{connectionId}/data/accountTransactions/{accountTransactionId}`: Get account transaction
- `list-bank-accounts` — `GET /companies/{companyId}/connections/{connectionId}/data/bankAccounts`: List bank accounts
- `get-bank-account` — `GET /companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}`: Get bank account
- `list-bank-account-transactions` — `GET /companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}/bankTransactions`: List bank transactions for bank account
- `get-bill-attachments` — `GET /companies/{companyId}/connections/{connectionId}/data/bills/{billId}/attachments`: List bill attachments
- `get-bill-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/bills/{billId}/attachments/{attachmentId}`: Get bill attachment
- `download-bill-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/bills/{billId}/attachments/{attachmentId}/download`: Download bill attachment
- `get-customer-attachments` — `GET /companies/{companyId}/connections/{connectionId}/data/customers/{customerId}/attachments`: List customer attachments
- `get-customer-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/customers/{customerId}/attachments/{attachmentId}`: Get customer attachment
- `download-customer-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/customers/{customerId}/attachments/{attachmentId}/download`: Download customer attachment
- `get-direct-costs` — `GET /companies/{companyId}/connections/{connectionId}/data/directCosts`: List direct costs
- `get-direct-cost` — `GET /companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}`: Get direct cost
- `list-direct-cost-attachments` — `GET /companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}/attachments`: List direct cost attachments
- `get-direct-cost-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}/attachments/{attachmentId}`: Get direct cost attachment
- `download-direct-cost-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}/attachments/{attachmentId}/download`: Download direct cost attachment
- `get-direct-incomes` — `GET /companies/{companyId}/connections/{connectionId}/data/directIncomes`: Get direct incomes
- `get-direct-income` — `GET /companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}`: Get direct income
- `list-direct-income-attachments` — `GET /companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}/attachments`: List direct income attachments
- `get-direct-income-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}/attachments/{attachmentId}`: Get direct income attachment
- `download-direct-income-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}/attachments/{attachmentId}/download`: Download direct income attachment
- `get-invoice-attachments` — `GET /companies/{companyId}/connections/{connectionId}/data/invoices/{invoiceId}/attachments`: Get invoice attachments
- `get-invoice-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/invoices/{invoiceId}/attachments/{attachmentId}`: Get invoice attachment
- `download-invoice-attachment` — `GET /companies/{companyId}/connections/{connectionId}/data/invoices/{invoiceId}/attachments/{attachmentId}/download`: Download invoice attachment
- `list-supplier-attachments` — `GET /companies/{companyId}/connections/{connectionId}/data/suppliers/{supplierId}/attachments`: List supplier attachments

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-accounting-2.1.0-openapi/`.
