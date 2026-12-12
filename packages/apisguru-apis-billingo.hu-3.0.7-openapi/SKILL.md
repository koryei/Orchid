---
name: apisguru-apis-billingo-hu-3-0-7-openapi
description: Call the Billingo API v3 API (version 3.0.7, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-billingo.hu-3.0.7-openapi. Use when a task mentions Billingo API v3 or operations such as ListBankAccount, CreateBankAccount, GetBankAccount.
---

# Billingo API v3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Billingo API v3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-billingo.hu-3.0.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-billingo.hu-3.0.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.billingo.hu/v3`.
4. Authentication: API key (`apikey`).

## Operations (25 of 31 shown)

- `ListBankAccount` — `GET /bank-accounts`: List all bank account
- `CreateBankAccount` — `POST /bank-accounts`: Create a bank account
- `GetBankAccount` — `GET /bank-accounts/{id}`: Retrieve a bank account
- `UpdateBankAccount` — `PUT /bank-accounts/{id}`: Update a bank account
- `DeleteBankAccount` — `DELETE /bank-accounts/{id}`: Delete a bank account
- `GetConversionRate` — `GET /currencies`: Get currencies exchange rate.
- `ListDocumentBlock` — `GET /document-blocks`: List all document blocks
- `ListDocument` — `GET /documents`: List all documents
- `CreateDocument` — `POST /documents`: Create a document
- `GetDocument` — `GET /documents/{id}`: Retrieve a document
- `CancelDocument` — `POST /documents/{id}/cancel`: Cancel a document
- `CreateDocumentFromProforma` — `POST /documents/{id}/create-from-proforma`: Create a document from proforma.
- `DownloadDocument` — `GET /documents/{id}/download`: Download a document in PDF format.
- `GetOnlineSzamlaStatus` — `GET /documents/{id}/online-szamla`: Retrieve a document Online Számla status
- `GetPayment` — `GET /documents/{id}/payments`: Retrieve a payment histroy
- `UpdatePayment` — `PUT /documents/{id}/payments`: Update payment history
- `DeletePayment` — `DELETE /documents/{id}/payments`: Delete all payment history on document
- `GetPublicUrl` — `GET /documents/{id}/public-url`: Retrieve a document download public url.
- `SendDocument` — `POST /documents/{id}/send`: Send invoice to given email adresses.
- `GetOrganizationData` — `GET /organization`: Retrieve a organization data.
- `ListPartner` — `GET /partners`: List all partners
- `CreatePartner` — `POST /partners`: Create a partner
- `GetPartner` — `GET /partners/{id}`: Retrieve a partner
- `UpdatePartner` — `PUT /partners/{id}`: Update a partner
- `DeletePartner` — `DELETE /partners/{id}`: Delete a partner

## Verify

Run `bun test` inside `packages/apisguru-apis-billingo.hu-3.0.7-openapi/`.
