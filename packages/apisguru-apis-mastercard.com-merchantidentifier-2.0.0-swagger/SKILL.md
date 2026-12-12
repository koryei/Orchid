---
name: apisguru-apis-mastercard-com-merchantidentifier-2-0-0-swagger
description: Call the Merchant Identifier API V2 API (version 2.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-merchantidentifier-2.0.0-swagger. Use when a task mentions Merchant Identifier API V2 or operations such as GetMerchantIdentifiers.
---

# Merchant Identifier API V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Merchant Identifier API V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-merchantidentifier-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-merchantidentifier-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.mastercard.com/merchant-id/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GetMerchantIdentifiers` — `GET /merchant-ids`: Returns merchant descriptor and locator information based on the criteria you provide. Information…

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-merchantidentifier-2.0.0-swagger/`.
