---
name: apisguru-apis-mastercard-com-repower-v2-swagger
description: Call the rePower API (version V2, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-repower-v2-swagger. Use when a task mentions rePower or operations such as repowerPost2, repowerReversalPost2.
---

# rePower

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the rePower API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-repower-v2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-repower-v2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mastercard.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `repowerPost2` — `POST /repower/v2/repower`: Mastercard rePower empowers consumers to instantly add money to eligible Mastercard cards.
- `repowerReversalPost2` — `POST /repower/v2/repowerreversal`: A Transfer Reversal is a request to reverse a previously submitted Mastercard rePower Transfer…

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-repower-v2-swagger/`.
