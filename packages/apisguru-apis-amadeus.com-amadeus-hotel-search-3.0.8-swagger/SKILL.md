---
name: apisguru-apis-amadeus-com-amadeus-hotel-search-3-0-8-swagger
description: Call the Hotel Search API API (version 3.0.8, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-hotel-search-3.0.8-swagger. Use when a task mentions Hotel Search API or operations such as getMultiHotelOffers, getOfferPricing.
---

# Hotel Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hotel Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-hotel-search-3.0.8-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-hotel-search-3.0.8-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v3`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getMultiHotelOffers` — `GET /shopping/hotel-offers`: getMultiHotelOffers
- `getOfferPricing` — `GET /shopping/hotel-offers/{offerId}`: getOfferPricing

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-hotel-search-3.0.8-swagger/`.
