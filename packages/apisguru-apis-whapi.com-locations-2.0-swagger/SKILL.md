---
name: apisguru-apis-whapi-com-locations-2-0-swagger
description: Call the Locations API (version 2.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whapi.com-locations-2.0-swagger. Use when a task mentions Locations or operations such as addressLookup, getCountries, getCountry.
---

# Locations

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Locations API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whapi.com-locations-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whapi.com-locations-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.whapi.com/v2/locations`.
4. Authentication: API key (`apiKey`).

## Operations (5)

- `addressLookup` — `GET /address/lookup/`: Retrieves a list of addresses when supplied with a house number or name and a postcode.
- `getCountries` — `GET /countries/`: Retrieves a list of countries and its currencies.
- `getCountry` — `GET /countries/{countryCode}`: Retrieves the specified country and its currency.
- `getCurrencies` — `GET /currencies/`: Retreives the list of currencies.
- `getCurrency` — `GET /currencies/{currencyCode}`: Retreives the specified currency.

## Verify

Run `bun test` inside `packages/apisguru-apis-whapi.com-locations-2.0-swagger/`.
