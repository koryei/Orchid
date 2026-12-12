---
name: apisguru-apis-mercedes-benz-com-dealer-1-0-swagger
description: Call the Dealer API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mercedes-benz.com-dealer-1.0-swagger. Use when a task mentions Dealer or operations such as countriesGET, dealersGET, dealerGET.
---

# Dealer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dealer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mercedes-benz.com-dealer-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mercedes-benz.com-dealer-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mercedes-benz.com/dealertryout/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `countriesGET` — `GET /countries`: This request returns the countries supported by the Dealer API
- `dealersGET` — `GET /dealers`: This request returns dealers (dealer, garage, retailer, etc.) for given parameters
- `dealerGET` — `GET /dealers/{dealerId}`: This request returns dealers for given parameters

## Verify

Run `bun test` inside `packages/apisguru-apis-mercedes-benz.com-dealer-1.0-swagger/`.
