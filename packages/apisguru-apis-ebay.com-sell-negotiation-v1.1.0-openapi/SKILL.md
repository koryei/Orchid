---
name: apisguru-apis-ebay-com-sell-negotiation-v1-1-0-openapi
description: Call the Negotiation API API (version v1.1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-negotiation-v1.1.0-openapi. Use when a task mentions Negotiation API or operations such as findEligibleItems, sendOfferToInterestedBuyers.
---

# Negotiation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Negotiation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-negotiation-v1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-negotiation-v1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (2)

- `findEligibleItems` — `GET /find_eligible_items`: This method evaluates a seller's current listings and returns the set of IDs that are eligible for…
- `sendOfferToInterestedBuyers` — `POST /send_offer_to_interested_buyers`: This method sends eligible buyers offers to purchase items in a listing at a discount.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-negotiation-v1.1.0-openapi/`.
