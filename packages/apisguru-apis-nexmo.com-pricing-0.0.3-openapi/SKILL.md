---
name: apisguru-apis-nexmo-com-pricing-0-0-3-openapi
description: Call the Pricing API API (version 0.0.3, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-pricing-0.0.3-openapi. Use when a task mentions Pricing API or operations such as retrievePricingAllCountries, retrievePrefixPricing, retrievePricingCountry.
---

# Pricing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pricing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-pricing-0.0.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-pricing-0.0.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.nexmo.com/account`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `retrievePricingAllCountries` — `GET /get-full-pricing/outbound/{type}`: Retrieve outbound pricing for all countries.
- `retrievePrefixPricing` — `GET /get-prefix-pricing/outbound/{type}`: Retrieve outbound pricing for a specific dialing prefix.
- `retrievePricingCountry` — `GET /get-pricing/outbound/{type}`: Retrieve outbound pricing for a specific country.

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-pricing-0.0.3-openapi/`.
