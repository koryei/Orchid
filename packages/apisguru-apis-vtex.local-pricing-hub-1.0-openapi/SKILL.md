---
name: apisguru-apis-vtex-local-pricing-hub-1-0-openapi
description: Call the Pricing Hub API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-pricing-hub-1.0-openapi. Use when a task mentions Pricing Hub or operations such as POST /api/pricing-hub/prices, ConfigExternalPriceSource.
---

# Pricing Hub

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pricing Hub API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-pricing-hub-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-pricing-hub-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (2)

- `POST /api/pricing-hub/prices`: Get Prices
- `ConfigExternalPriceSource` — `PUT /config`: Configure External Price Source

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-pricing-hub-1.0-openapi/`.
