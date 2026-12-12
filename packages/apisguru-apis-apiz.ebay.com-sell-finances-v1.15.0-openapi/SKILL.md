---
name: apisguru-apis-apiz-ebay-com-sell-finances-v1-15-0-openapi
description: Call the eBay Finances API API (version v1.15.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apiz.ebay.com-sell-finances-v1.15.0-openapi. Use when a task mentions eBay Finances API or operations such as getPayouts, getPayout, getPayoutSummary.
---

# eBay Finances API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eBay Finances API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apiz.ebay.com-sell-finances-v1.15.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apiz.ebay.com-sell-finances-v1.15.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apiz.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (7)

- `getPayouts` — `GET /payout`: Important!
- `getPayout` — `GET /payout/{payout_Id}`: Important!
- `getPayoutSummary` — `GET /payout_summary`: Important!
- `getSellerFundsSummary` — `GET /seller_funds_summary`: Important!
- `getTransactions` — `GET /transaction`: Important!
- `getTransactionSummary` — `GET /transaction_summary`: Important!
- `getTransfer` — `GET /transfer/{transfer_Id}`: Important!

## Verify

Run `bun test` inside `packages/apisguru-apis-apiz.ebay.com-sell-finances-v1.15.0-openapi/`.
