---
name: apisguru-apis-ebay-com-commerce-taxonomy-v1-0-0-swagger
description: Call the Taxonomy API API (version v1.0.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-commerce-taxonomy-v1.0.0-swagger. Use when a task mentions Taxonomy API or operations such as getCategoryTree, fetchItemAspects, getCategorySubtree.
---

# Taxonomy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Taxonomy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-commerce-taxonomy-v1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-commerce-taxonomy-v1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com/commerce/taxonomy/v1`.
4. Authentication: OAuth 2.0 (`ClientCredentials`).

## Operations (8)

- `getCategoryTree` — `GET /category_tree/{category_tree_id}`: Get a Category Tree
- `fetchItemAspects` — `GET /category_tree/{category_tree_id}/fetch_item_aspects`: Get Aspects for All Leaf Categories in a Marketplace
- `getCategorySubtree` — `GET /category_tree/{category_tree_id}/get_category_subtree`: Get a Category Subtree
- `getCategorySuggestions` — `GET /category_tree/{category_tree_id}/get_category_suggestions`: Get Suggested Categories
- `getCompatibilityProperties` — `GET /category_tree/{category_tree_id}/get_compatibility_properties`: Get Compatibility Properties
- `getCompatibilityPropertyValues` — `GET /category_tree/{category_tree_id}/get_compatibility_property_values`: Get Compatibility Property Values
- `getItemAspectsForCategory` — `GET /category_tree/{category_tree_id}/get_item_aspects_for_category`: Note: The General Availability (GA) version of the Taxonomy API has been released.
- `getDefaultCategoryTreeId` — `GET /get_default_category_tree_id`: Get a Default Category Tree ID

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-commerce-taxonomy-v1.0.0-swagger/`.
