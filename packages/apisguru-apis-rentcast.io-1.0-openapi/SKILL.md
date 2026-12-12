---
name: apisguru-apis-rentcast-io-1-0-openapi
description: Call the RentCast API API (version 1.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rentcast.io-1.0-openapi. Use when a task mentions RentCast API or operations such as rent-estimate-long-term, value-estimate, rental-listings-long-term.
---

# RentCast API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RentCast API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rentcast.io-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rentcast.io-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.rentcast.io/v1`.
4. Authentication: API key (`sec0`).

## Operations (10)

- `rent-estimate-long-term` — `GET /avm/rent/long-term`: Rent Estimate
- `value-estimate` — `GET /avm/value`: Value Estimate
- `rental-listings-long-term` — `GET /listings/rental/long-term`: Rental Listings
- `rental-listing-long-term-by-id` — `GET /listings/rental/long-term/{id}`: Rental Listing by Id
- `sale-listings` — `GET /listings/sale`: Sale Listings
- `sale-listing-by-id` — `GET /listings/sale/{id}`: Sale Listing by Id
- `market-statistics` — `GET /markets`: Market Statistics
- `property-records` — `GET /properties`: Property Records
- `property-records-random` — `GET /properties/random`: Random Property Records
- `property-record-by-id` — `GET /properties/{id}`: Property Record by Id

## Verify

Run `bun test` inside `packages/apisguru-apis-rentcast.io-1.0-openapi/`.
