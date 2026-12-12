---
name: apisguru-apis-ebay-com-buy-feed-v1-beta-34-0-openapi
description: Call the Item Feed Service API (version v1beta.34.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-buy-feed-v1beta.34.0-openapi. Use when a task mentions Item Feed Service or operations such as getItemFeed, getItemGroupFeed, getItemPriorityFeed.
---

# Item Feed Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Item Feed Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-buy-feed-v1_beta.34.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-buy-feed-v1_beta.34.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com/buy/feed/v1beta`.
4. Authentication: OAuth 2.0 (`ClientCredentials`).

## Operations (4)

- `getItemFeed` — `GET /item`: This method lets you download a TSVGZIP (tab separated value gzip) Item feed file.
- `getItemGroupFeed` — `GET /item_group`: This method lets you download a TSVGZIP (tab separated value gzip) Item Group feed file.
- `getItemPriorityFeed` — `GET /item_priority`: Using this method, you can download a TSVGZIP (tab separated value gzip) Item Priority feed file…
- `getItemSnapshotFeed` — `GET /item_snapshot`: The Hourly Snapshot feed file is generated each hour every day for most categories.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-buy-feed-v1_beta.34.0-openapi/`.
