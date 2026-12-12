---
name: apisguru-apis-amadeus-com-amadeus-branded-fares-upsell-1-0-4ab5d
description: Call the Branded Fares Upsell API (version 1.0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-branded-fares-upsell-1.0.1-swagger. Use when a task mentions Branded Fares Upsell or operations such as upsellAirOffers.
---

# Branded Fares Upsell

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Branded Fares Upsell API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-branded-fares-upsell-1.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-branded-fares-upsell-1.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `upsellAirOffers` — `POST /shopping/flight-offers/upselling`: Return a list of upsell Flight Offers based on given Flight Offers

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-branded-fares-upsell-1.0.1-swagger/`.
