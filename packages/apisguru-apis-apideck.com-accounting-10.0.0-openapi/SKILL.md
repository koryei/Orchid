---
name: apisguru-apis-apideck-com-accounting-10-0-0-openapi
description: Call the Accounting API API (version 10.0.0, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-accounting-10.0.0-openapi. Use when a task mentions Accounting API or operations such as balanceSheetOne, billsAll, billsAdd.
---

# Accounting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Accounting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-accounting-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-accounting-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (25 of 58 shown)

- `balanceSheetOne` — `GET /accounting/balance-sheet`: Get BalanceSheet
- `billsAll` — `GET /accounting/bills`: List Bills
- `billsAdd` — `POST /accounting/bills`: Create Bill
- `billsOne` — `GET /accounting/bills/{id}`: Get Bill
- `billsDelete` — `DELETE /accounting/bills/{id}`: Delete Bill
- `billsUpdate` — `PATCH /accounting/bills/{id}`: Update Bill
- `companyInfoOne` — `GET /accounting/company-info`: Get company info
- `creditNotesAll` — `GET /accounting/credit-notes`: List Credit Notes
- `creditNotesAdd` — `POST /accounting/credit-notes`: Create Credit Note
- `creditNotesOne` — `GET /accounting/credit-notes/{id}`: Get Credit Note
- `creditNotesDelete` — `DELETE /accounting/credit-notes/{id}`: Delete Credit Note
- `creditNotesUpdate` — `PATCH /accounting/credit-notes/{id}`: Update Credit Note
- `customersAll` — `GET /accounting/customers`: List Customers
- `customersAdd` — `POST /accounting/customers`: Create Customer
- `customersOne` — `GET /accounting/customers/{id}`: Get Customer
- `customersDelete` — `DELETE /accounting/customers/{id}`: Delete Customer
- `customersUpdate` — `PATCH /accounting/customers/{id}`: Update Customer
- `invoiceItemsAll` — `GET /accounting/invoice-items`: List Invoice Items
- `invoiceItemsAdd` — `POST /accounting/invoice-items`: Create Invoice Item
- `invoiceItemsOne` — `GET /accounting/invoice-items/{id}`: Get Invoice Item
- `invoiceItemsDelete` — `DELETE /accounting/invoice-items/{id}`: Delete Invoice Item
- `invoiceItemsUpdate` — `PATCH /accounting/invoice-items/{id}`: Update Invoice Item
- `invoicesAll` — `GET /accounting/invoices`: List Invoices
- `invoicesAdd` — `POST /accounting/invoices`: Create Invoice
- `invoicesOne` — `GET /accounting/invoices/{id}`: Get Invoice

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-accounting-10.0.0-openapi/`.
