---
name: apisguru-apis-ebay-com-buy-deal-v1-3-0-openapi
description: Call the Deal API API (version v1.3.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-buy-deal-v1.3.0-openapi. Use when a task mentions Deal API or operations such as getDealItems, getEvents, getEvent.
---

# Deal API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Deal API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-buy-deal-v1.3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-buy-deal-v1.3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (4)

- `getDealItems` — `GET /deal_item`: This method retrieves a paginated set of deal items.
- `getEvents` — `GET /event`: This method returns paginated results containing all eBay events for the specified marketplace.
- `getEvent` — `GET /event/{event_id}`: This method retrieves the details for an eBay event.
- `getEventItems` — `GET /event_item`: This method returns a paginated set of event items.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-buy-deal-v1.3.0-openapi/`.
