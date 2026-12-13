---
name: apisguru-apis-billingo-hu-3-0-7-openapi
description: Call the Billingo API v3 API (version 3.0.7, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-billingo.hu-3.0.7-openapi. Use when a task mentions Billingo API v3 or operations such as ListBankAccount, CreateBankAccount, GetBankAccount.
---

# Billingo API v3

## When to use this

Use it when you need to talk to the Billingo API v3 API and want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by
hand.

Trigger phrases that should bring you here, each backed by a real operation in
this package:

- "List my Billingo bank accounts" / "Create a bank account in Billingo" → `ListBankAccount`, `CreateBankAccount`, `GetBankAccount`, `UpdateBankAccount`, `DeleteBankAccount`.
- "What is the HUF to EUR exchange rate?" → `GetConversionRate`.
- "Which invoice blocks (invoice pads) does my company have?" → `ListDocumentBlock`.
- "Show my invoices from last month" / "Find unpaid documents" → `ListDocument` (filters: partner, payment status, date range, number range).
- "Issue an invoice" / "Create a proforma or draft" → `CreateDocument`.
- "Open invoice 42" → `GetDocument`.
- "Cancel that invoice" → `CancelDocument`.
- "Turn this proforma into an invoice" → `CreateDocumentFromProforma`.
- "Download the invoice PDF" / "Where can I get the PDF?" → `DownloadDocument`, `GetPublicUrl`.
- "Has the invoice reached NAV Online Számla?" → `GetOnlineSzamlaStatus`.
- "Record a payment on this document" / "Show or clear its payment history" → `GetPayment`, `UpdatePayment`, `DeletePayment`.
- "Email the invoice to the customer" → `SendDocument`.
- "What are my company details?" → `GetOrganizationData`.
- "Add or edit a customer (partner)" → `ListPartner`, `CreatePartner`, `GetPartner`, `UpdatePartner`, `DeletePartner`.
- "Add a product to the catalogue" / "Change a product price" → `ListProduct`, `CreateProduct`, `GetProduct`, `UpdateProduct`, `DeleteProduct`.
- "This ID comes from the old Billingo system, what is the new ID?" → `GetId`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-billingo.hu-3.0.7-openapi/src/client.ts`. Create it with `new OrchidClient({ apiKey })` (or `createClient`). `SDK_ENDPOINTS` lists every operation as method, path and operation id, and `OrchidClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-billingo.hu-3.0.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://api.billingo.hu/v3`.
4. Authentication: API key in the `X-API-KEY` header. The client adds it when you pass `apiKey`.
5. Errors: a failed call throws `ApiError` (with `status` and `body`) in the SDK, and returns an error result (`isError: true`) from an MCP tool.

## Operations (31)

- `ListBankAccount` — `GET /bank-accounts`: List all bank accounts
- `CreateBankAccount` — `POST /bank-accounts`: Create a bank account
- `GetBankAccount` — `GET /bank-accounts/{id}`: Retrieve a bank account
- `UpdateBankAccount` — `PUT /bank-accounts/{id}`: Update a bank account
- `DeleteBankAccount` — `DELETE /bank-accounts/{id}`: Delete a bank account
- `GetConversionRate` — `GET /currencies`: Get the currencies exchange rate
- `ListDocumentBlock` — `GET /document-blocks`: List all document blocks
- `ListDocument` — `GET /documents`: List all documents
- `CreateDocument` — `POST /documents`: Create a document
- `GetDocument` — `GET /documents/{id}`: Retrieve a document
- `CancelDocument` — `POST /documents/{id}/cancel`: Cancel a document
- `CreateDocumentFromProforma` — `POST /documents/{id}/create-from-proforma`: Create a document from a proforma
- `DownloadDocument` — `GET /documents/{id}/download`: Download a document in PDF format
- `GetOnlineSzamlaStatus` — `GET /documents/{id}/online-szamla`: Retrieve a document Online Számla status
- `GetPayment` — `GET /documents/{id}/payments`: Retrieve a payment history
- `UpdatePayment` — `PUT /documents/{id}/payments`: Update payment history
- `DeletePayment` — `DELETE /documents/{id}/payments`: Delete all payment history on a document
- `GetPublicUrl` — `GET /documents/{id}/public-url`: Retrieve a document download public URL
- `SendDocument` — `POST /documents/{id}/send`: Send an invoice to the given email addresses
- `GetOrganizationData` — `GET /organization`: Retrieve organization data
- `ListPartner` — `GET /partners`: List all partners
- `CreatePartner` — `POST /partners`: Create a partner
- `GetPartner` — `GET /partners/{id}`: Retrieve a partner
- `UpdatePartner` — `PUT /partners/{id}`: Update a partner
- `DeletePartner` — `DELETE /partners/{id}`: Delete a partner
- `ListProduct` — `GET /products`: List all products
- `CreateProduct` — `POST /products`: Create a product
- `GetProduct` — `GET /products/{id}`: Retrieve a product
- `UpdateProduct` — `PUT /products/{id}`: Update a product
- `DeleteProduct` — `DELETE /products/{id}`: Delete a product
- `GetId` — `GET /utils/convert-legacy-id/{id}`: Convert a legacy ID to a v3 ID

## Verify

Run `bun test` inside `packages/apisguru-apis-billingo.hu-3.0.7-openapi/`.
