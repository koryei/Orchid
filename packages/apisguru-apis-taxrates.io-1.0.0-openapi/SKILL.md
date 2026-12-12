---
name: apisguru-apis-taxrates-io-1-0-0-openapi
description: Call the Taxrates.io API API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-taxrates.io-1.0.0-openapi. Use when a task mentions Taxrates.io API or operations such as taxRatesByCountryCode, taxRatesByIpAddress, allTaxRates.
---

# Taxrates.io API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Taxrates.io API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-taxrates.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-taxrates.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.taxrates.io/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `taxRatesByCountryCode` — `GET /v1/tax/countrycode`: Tax rates by Country Code
- `taxRatesByIpAddress` — `GET /v1/tax/ip`: Tax rates by IP address
- `allTaxRates` — `GET /v3/tax/rates`: All tax rates

## Verify

Run `bun test` inside `packages/apisguru-apis-taxrates.io-1.0.0-openapi/`.
