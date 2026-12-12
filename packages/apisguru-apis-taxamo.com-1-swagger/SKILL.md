---
name: apisguru-apis-taxamo-com-1-swagger
description: Call the Taxamo API (version 1, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-taxamo.com-1-swagger. Use when a task mentions Taxamo or operations such as getCountriesDict, getCurrenciesDict, getProductTypesDict.
---

# Taxamo

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Taxamo API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-taxamo.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-taxamo.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.taxamo.com`.
4. Authentication: API key (`apiKey`).

## Operations (25 of 36 shown)

- `getCountriesDict` — `GET /api/v1/dictionaries/countries`: Countries
- `getCurrenciesDict` — `GET /api/v1/dictionaries/currencies`: Currencies
- `getProductTypesDict` — `GET /api/v1/dictionaries/product_types`: Product types
- `locateMyIP` — `GET /api/v1/geoip`: Locate IP
- `locateGivenIP` — `GET /api/v1/geoip/{ip}`: Locate provided IP
- `getDomesticSummaryReport` — `GET /api/v1/reports/domestic/summary`: Calculate domestic summary
- `getEuViesReport` — `GET /api/v1/reports/eu/vies`: Calculate EU VIES report
- `getDetailedRefunds` — `GET /api/v1/settlement/detailed_refunds`: Detailed refunds
- `getRefunds` — `GET /api/v1/settlement/refunds`: Fetch refunds
- `getSettlementSummary` — `GET /api/v1/settlement/summary/{quarter}`: Fetch summary
- `getSettlement` — `GET /api/v1/settlement/{quarter}`: Fetch settlement
- `getSettlementStatsByCountry` — `GET /api/v1/stats/settlement/by_country`: Settlement by country
- `getSettlementStatsByTaxationType` — `GET /api/v1/stats/settlement/by_taxation_type`: Settlement by tax type
- `getDailySettlementStats` — `GET /api/v1/stats/settlement/daily`: Settlement stats over time
- `getTransactionsStats` — `GET /api/v1/stats/transactions`: Transaction stats
- `getTransactionsStatsByCountry` — `GET /api/v1/stats/transactions/by_country`: Settlement by country
- `calculateSimpleTax` — `GET /api/v1/tax/calculate`: Simple tax
- `calculateTax` — `POST /api/v1/tax/calculate`: Calculate tax
- `calculateTaxLocation` — `GET /api/v1/tax/location/calculate`: Calculate location
- `validateTaxNumber` — `GET /api/v1/tax/vat_numbers/{tax_number}/validate`: Validate VAT number
- `listTransactions` — `GET /api/v1/transactions`: Browse transactions
- `createTransaction` — `POST /api/v1/transactions`: Store transaction
- `getTransaction` — `GET /api/v1/transactions/{key}`: Retrieve transaction data.
- `updateTransaction` — `PUT /api/v1/transactions/{key}`: Update transaction
- `cancelTransaction` — `DELETE /api/v1/transactions/{key}`: Delete transaction

## Verify

Run `bun test` inside `packages/apisguru-apis-taxamo.com-1-swagger/`.
