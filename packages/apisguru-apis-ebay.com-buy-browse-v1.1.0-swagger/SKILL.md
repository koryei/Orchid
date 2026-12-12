---
name: apisguru-apis-ebay-com-buy-browse-v1-1-0-swagger
description: Call the Browse API API (version v1.1.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-buy-browse-v1.1.0-swagger. Use when a task mentions Browse API or operations such as getItems, getItemByLegacyId, getItemsByItemGroup.
---

# Browse API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Browse API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-buy-browse-v1.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-buy-browse-v1.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com/buy/browse/v1`.
4. Authentication: OAuth 2.0 (`AuthorizationCode`), OAuth 2.0 (`ClientCredentials`).

## Operations (11)

- `getItems` — `GET /item/`: This method retrieves the details of specific items that the buyer needs to make a purchasing…
- `getItemByLegacyId` — `GET /item/get_item_by_legacy_id`: This method is a bridge between the eBay legacy APIs, such as Shopping, and Finding and the eBay…
- `getItemsByItemGroup` — `GET /item/get_items_by_item_group`: This method retrieves the details of the individual items in an item group.
- `getItem` — `GET /item/{item_id}`: This method retrieves the details of a specific item, such as description, price, category, all…
- `checkCompatibility` — `POST /item/{item_id}/check_compatibility`: This method checks if a product is compatible with the specified item.
- `search` — `GET /item_summary/search`: This method searches for eBay items by various query parameters and retrieves summaries of the…
- `searchByImage` — `POST /item_summary/search_by_image`: This is an Experimental method.
- `getShoppingCart` — `GET /shopping_cart/`: This is an experimental method.
- `addItem` — `POST /shopping_cart/add_item`: This is an Experimental method.
- `removeItem` — `POST /shopping_cart/remove_item`: This is an experimental method.
- `updateQuantity` — `POST /shopping_cart/update_quantity`: This is an experimental method.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-buy-browse-v1.1.0-swagger/`.
