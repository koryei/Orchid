---
name: apisguru-apis-mastercard-com-locations-1-0-0-swagger
description: Call the Locations API API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-locations-1.0.0-swagger. Use when a task mentions Locations API or operations such as GET /atms/v1/atm, GET /atms/v1/country, GET /atms/v1/countrysubdivision.
---

# Locations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Locations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-locations-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-locations-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `GET /atms/v1/atm`: Returns detailed information about an ATM location. This information can be used to display ATMs…
- `GET /atms/v1/country`: Returns countries with valid ATM locations.
- `GET /atms/v1/countrysubdivision`: Returns country subdivisions that have ATM locations. A country subdivision is a segment within a…
- `GET /merchants/v1/category`: Returns a list of all merchant categories for contactless and cash back merchants (example…
- `GET /merchants/v1/country`: Returns countries that have Merchants offering the following services: accept contactless-enabled…
- `GET /merchants/v1/countrysubdivision`: Returns country subdivisions that have Merchants offering the following services: accept…
- `GET /merchants/v1/merchant`: Returns merchant location information for merchants offering the following services: accept…

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-locations-1.0.0-swagger/`.
