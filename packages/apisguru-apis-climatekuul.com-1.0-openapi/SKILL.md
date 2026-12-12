---
name: apisguru-apis-climatekuul-com-1-0-openapi
description: Call the climateKuul live API (version 1.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-climatekuul.com-1.0-openapi. Use when a task mentions climateKuul live or operations such as airtravelCoordinates, confirmCarbonOffset4, confirmPayment4.
---

# climateKuul live

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the climateKuul live API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-climatekuul.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-climatekuul.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.climatekuul.com:8000/footprint`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 26 shown)

- `airtravelCoordinates` — `POST /airtravelCoordinates`: airtravelCoordinates
- `confirmCarbonOffset4` — `PATCH /airtravelCoordinates/confirmCarbonOffset`: confirmCarbonOffset
- `confirmPayment4` — `PATCH /airtravelCoordinates/confirmPayment`: confirmPayment
- `confirmsPlanting4` — `PATCH /airtravelCoordinates/confirmPlanting`: confirmPlanting
- `confirmPaymentOfTransaction4` — `PATCH /airtravelCoordinates/confirmTransaction`: confirmTransaction
- `airtravelMultileg` — `POST /airtravelMultileg`: airtravelMultileg
- `confirmCarbonOffset3` — `PATCH /airtravelMultileg/confirmCarbonOffset`: confirmCarbonOffset
- `confirmPayment3` — `PATCH /airtravelMultileg/confirmPayment`: confirmPayment
- `confirmsPlanting3` — `PATCH /airtravelMultileg/confirmPlanting`: confirmPlanting
- `confirmPaymentOfTransaction3` — `PATCH /airtravelMultileg/confirmTransaction`: confirmTransaction
- `ecommerceDelivery` — `POST /ecommerceDelivery`: ecommerceDelivery
- `confirmCarbonOffset1` — `PATCH /ecommerceDelivery/confirmCarbonOffset`: confirmCarbonOffset
- `confirmPayment1` — `PATCH /ecommerceDelivery/confirmPayment`: confirmPayment
- `confirmsPlanting2` — `PATCH /ecommerceDelivery/confirmPlanting`: confirmPlanting
- `confirmPaymentOfTransaction1` — `PATCH /ecommerceDelivery/confirmTransaction`: confirmTransaction
- `requestApiKey` — `POST /requestApiKey`: requestApiKey
- `roadDistance` — `POST /roadDistance`: RoadDistance
- `confirmCarbonOffset5` — `PATCH /roadDistance/confirmCarbonOffset`: confirmCarbonOffset
- `confirmPayment5` — `PATCH /roadDistance/confirmPayment`: confirmPayment
- `confirmsPlanting5` — `PATCH /roadDistance/confirmPlanting`: confirmPlanting
- `confirmPaymentOfTransaction5` — `PATCH /roadDistance/confirmTransaction`: confirmTransaction
- `urbanDelivery` — `POST /urbanDelivery`: urbanDelivery
- `confirmCarbonOffset` — `PATCH /urbanDelivery/confirmCarbonOffset`: confirmCarbonOffset
- `confirmPayment` — `PATCH /urbanDelivery/confirmPayment`: confirmPayment
- `confirmsPlanting` — `PATCH /urbanDelivery/confirmPlanting`: confirmPlanting

## Verify

Run `bun test` inside `packages/apisguru-apis-climatekuul.com-1.0-openapi/`.
