---
name: apisguru-apis-xtrf-eu-2-0-openapi
description: Call the XTRF Home Portal API API (version 2.0, 284 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-xtrf.eu-2.0-openapi. Use when a task mentions XTRF Home Portal API or operations such as getAll, create1, downloadDocuments.
---

# XTRF Home Portal API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the XTRF Home Portal API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-xtrf.eu-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-xtrf.eu-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://presentation.s.xtrf.eu/home-api`.
4. Authentication: API key (`X-AUTH-ACCESS-TOKEN`).

## Operations (25 of 284 shown)

- `getAll` — `GET /accounting/customers/invoices`: Lists all client invoices in all statuses (including not ready and drafts) that have been updated…
- `create1` — `POST /accounting/customers/invoices`: Creates a new invoice.
- `downloadDocuments` — `POST /accounting/customers/invoices/documents`: Generates client invoices' documents.
- `getAllIds` — `GET /accounting/customers/invoices/ids`: Returns client invoices' internal identifiers.
- `sendReminders` — `POST /accounting/customers/invoices/sendReminders`: Sends reminders. Returns number of sent e-mails.
- `getById` — `GET /accounting/customers/invoices/{invoiceId}`: Returns client invoice details.
- `delete1` — `DELETE /accounting/customers/invoices/{invoiceId}`: Removes a client invoice.
- `getDates` — `GET /accounting/customers/invoices/{invoiceId}/dates`: Returns dates of a given client invoice.
- `getDocument` — `GET /accounting/customers/invoices/{invoiceId}/document`: Generates client invoice document (PDF).
- `duplicate` — `POST /accounting/customers/invoices/{invoiceId}/duplicate`: Duplicate client invoice.
- `duplicateAsProForma` — `POST /accounting/customers/invoices/{invoiceId}/duplicate/proForma`: Duplicate client invoice as pro forma.
- `getPaymentTerms` — `GET /accounting/customers/invoices/{invoiceId}/paymentTerms`: Returns payment terms of a given client invoice.
- `getPayments` — `GET /accounting/customers/invoices/{invoiceId}/payments`: Returns all payments for the client invoice.
- `createPayment` — `POST /accounting/customers/invoices/{invoiceId}/payments`: Adds a new payment to the client invoice. The invoice payment status (Not Paid, Partially Paid…
- `sendReminder` — `POST /accounting/customers/invoices/{invoiceId}/sendReminder`: Sends reminder.
- `delete2` — `DELETE /accounting/customers/payments/{paymentId}`: Removes a customer payment.
- `getAll2` — `GET /accounting/providers/invoices`: Lists all vendor invoices in all statuses (including not ready and drafts) that have been updated…
- `create4` — `POST /accounting/providers/invoices`: Creates a new invoice.
- `getAllIds3` — `GET /accounting/providers/invoices/ids`: Returns vendor invoices' internal identifiers.
- `getById3` — `GET /accounting/providers/invoices/{invoiceId}`: Returns provider invoice details.
- `delete6` — `DELETE /accounting/providers/invoices/{invoiceId}`: Removes a provider invoice.
- `getDocument1` — `GET /accounting/providers/invoices/{invoiceId}/document`: Generates provider invoice document (PDF).
- `getPayments1` — `GET /accounting/providers/invoices/{invoiceId}/payments`: Returns all payments for the vendor invoice.
- `createPayment1` — `POST /accounting/providers/invoices/{invoiceId}/payments`: Creates a new payment on the vendor account and assigns the payment to the invoice.
- `send` — `POST /accounting/providers/invoices/{invoiceId}/send`: Sends a provider invoice.

## Verify

Run `bun test` inside `packages/apisguru-apis-xtrf.eu-2.0-openapi/`.
