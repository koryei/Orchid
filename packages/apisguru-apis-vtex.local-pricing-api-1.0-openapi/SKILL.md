---
name: apisguru-apis-vtex-local-pricing-api-1-0-openapi
description: Call the Pricing API API (version 1.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-pricing-api-1.0-openapi. Use when a task mentions Pricing API or operations such as GetPricingConfig, GetPricingv2Status, getallpricetablesandrules.
---

# Pricing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pricing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-pricing-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-pricing-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (14)

- `GetPricingConfig` — `GET /pricing/config`: Get Pricing Configuration
- `GetPricingv2Status` — `GET /pricing/migration`: Get Pricing v2 Status
- `getallpricetablesandrules` — `GET /pricing/pipeline/catalog`: Get all price tables and their rules
- `Getrulesforapricetable` — `GET /pricing/pipeline/catalog/{priceTableId}`: Get rules for a price table
- `PUT /pricing/pipeline/catalog/{priceTableId}`: Update rules for a price table
- `GetPrice` — `GET /pricing/prices/{itemId}`: Get Price
- `CreateUpdatePriceOrFixedPrice` — `PUT /pricing/prices/{itemId}`: Create or Update Base Price or Fixed Prices
- `DeletePrice` — `DELETE /pricing/prices/{itemId}`: Delete Price
- `GetComputedPricebypricetable` — `GET /pricing/prices/{itemId}/computed/{priceTableId}`: Get Computed Price by price table or trade policy
- `GetFixedPrices` — `GET /pricing/prices/{itemId}/fixed`: Get Fixed Prices
- `GetFixedPricesonapricetable` — `GET /pricing/prices/{itemId}/fixed/{priceTableId}`: Get Fixed Prices on a price table or trade policy
- `createorupdatefixedpricesonpricetableortradepolicy` — `POST /pricing/prices/{itemId}/fixed/{priceTableId}`: Create or Update Fixed Prices on a price table or trade policy
- `Deletefixedpricesonapricetableortradepolicy` — `DELETE /pricing/prices/{itemId}/fixed/{priceTableId}`: Delete Fixed Prices on a price table or trade policy
- `Listpricetables` — `GET /pricing/tables`: List price tables

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-pricing-api-1.0-openapi/`.
