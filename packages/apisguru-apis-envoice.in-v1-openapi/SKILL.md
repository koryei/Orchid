---
name: apisguru-apis-envoice-in-v1-openapi
description: Call the API v1.0.0 API (version v1, 61 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-envoice.in-v1-openapi. Use when a task mentions API v1.0.0 or operations such as ClientApiAll, ClientApiCanDelete, ClientApiDelete.
---

# API v1.0.0

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API v1.0.0 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-envoice.in-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-envoice.in-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.envoice.in`.
4. Authentication: API key (`x-auth-key`), API key (`x-auth-secret`).

## Operations (25 of 61 shown)

- `ClientApiAll` — `GET /api/client/all`: Return all clients for the account
- `ClientApiCanDelete` — `GET /api/client/candelete`: Check if the provided client can be deleted
- `ClientApiDelete` — `POST /api/client/delete`: Delete an existing client
- `ClientApiDetails` — `GET /api/client/details`: Return client details. Activities and invoices included.
- `ClientApiNew` — `POST /api/client/new`: Create a client
- `ClientApiUpdate` — `POST /api/client/update`: Update an existing client
- `EstimationApiAll` — `GET /api/estimation/all`: Return all estimation for the account
- `EstimationApiChangeStatus` — `POST /api/estimation/changestatus`: Change estimation status
- `EstimationApiConvert` — `POST /api/estimation/convert`: Convert the estimation to an invoice
- `EstimationApiDelete` — `POST /api/estimation/delete`: Delete an existing estimation
- `EstimationApiDetails` — `GET /api/estimation/details`: Return estimation data
- `EstimationApiNew` — `POST /api/estimation/new`: Create an estimation
- `EstimationApiSendToClient` — `POST /api/estimation/sendtoclient`: Send the provided estimation to the client
- `EstimationApiStatus` — `GET /api/estimation/status`: Retrieve the status of the estimation
- `EstimationApiUpdate` — `POST /api/estimation/update`: Update an existing estimation
- `EstimationApiUri` — `GET /api/estimation/uri`: Return the unique url to the client's invoice
- `GeneralApiCountries` — `GET /api/general/countries`: Return all of the platform supported countries
- `GeneralApiCurrencies` — `GET /api/general/currencies`: Return all of the platform supported currencies
- `GeneralApiDateFormats` — `GET /api/general/dateformats`: Return all of the platform supported Date Formats
- `GeneralApiUiLanguages` — `GET /api/general/uilanguages`: Return all of the platform supported UI languages
- `InvoiceApiAll` — `GET /api/invoice/all`: Return all invoices for the account
- `GET /api/invoice/allcategories`: Return all invoice categories for the account
- `InvoiceApiChangeStatus` — `POST /api/invoice/changestatus`: Change invoice status
- `InvoiceApiDelete` — `POST /api/invoice/delete`: Delete an existing invoice
- `POST /api/invoice/deletecategory`: Delete an existing invoice category

## Verify

Run `bun test` inside `packages/apisguru-apis-envoice.in-v1-openapi/`.
