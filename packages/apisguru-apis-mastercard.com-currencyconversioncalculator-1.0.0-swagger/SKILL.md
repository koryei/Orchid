---
name: apisguru-apis-mastercard-com-currencyconversioncalculator-3c9e6
description: Call the API for the Settlement Currency Rate converter API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-currencyconversioncalculator-1.0.0-swagger. Use when a task mentions API for the Settlement Currency Rate converter or operations such as getConversionDetailUsingGET, isRateIssuedUsingGET, getCurrencyRateDataUsingGET.
---

# API for the Settlement Currency Rate converter

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API for the Settlement Currency Rate converter API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-currencyconversioncalculator-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-currencyconversioncalculator-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.mastercard.com/mcapi/settlement/currencyrate`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `getConversionDetailUsingGET` — `GET /conversion-rate`: Get the currency conversion rate details.
- `isRateIssuedUsingGET` — `GET /conversion-rate-issued`: Determine if the settlement rate has been issued.
- `getCurrencyRateDataUsingGET` — `GET /settlement-currencies`: getCurrencyRateData

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-currencyconversioncalculator-1.0.0-swagger/`.
