---
name: apisguru-apis-vatapi-com-1-swagger
description: Call the VAT API API (version 1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vatapi.com-1-swagger. Use when a task mentions VAT API or operations such as countrycodecheck, currencyconversion, createinvoice.
---

# VAT API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VAT API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vatapi.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vatapi.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vatapi.com/v1`.
4. Authentication: API key (`apikey`).

## Operations (11)

- `countrycodecheck` — `GET /country-code-check`: Retrieve a countries VAT rates by its 2 digit country code
- `currencyconversion` — `GET /currency-conversion`: Convert a currency
- `createinvoice` — `POST /invoice`: Create a VAT invoice
- `getinvoice` — `GET /invoice/{id}`: Retrieve an invoice
- `invoiceupdate` — `PUT /invoice/{id}`: Update an existing invoice
- `invoicedelete` — `DELETE /invoice/{id}`: Delete an invoice
- `ipcheck` — `GET /ip-check`: Retrieve a countries VAT rates from an IP address
- `apiusage` — `GET /usage-check`: Check api requests remaining on current subscription plan
- `vatnumbervalidate` — `GET /vat-number-check`: Validate a VAT number
- `convertprice` — `GET /vat-price`: Convert a price to or from VAT price.
- `vatrates` — `GET /vat-rates`: Retrieve all current EU VAT rates

## Verify

Run `bun test` inside `packages/apisguru-apis-vatapi.com-1-swagger/`.
