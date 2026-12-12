---
name: apisguru-apis-reverb-com-3-0-openapi
description: Call the reverb API (version 3.0, 163 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-reverb.com-3.0-openapi. Use when a task mentions reverb or operations such as GET /articles, GET /articles/categories, GET /categories.
---

# reverb

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the reverb API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-reverb.com-3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-reverb.com-3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.reverb.com/api`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 163 shown)

- `GET /articles`
- `GET /articles/categories`: List of all article categories
- `GET /categories`: List of supported product categories
- `GET /categories/flat`
- `GET /categories/taxonomy`: Full taxonomy tree of categories including middle categories
- `GET /categories/{product_type}/{category}`: Get subcategory details
- `GET /categories/{uuid}`: Get category details
- `GET /comparison_shopping_pages`: Returns a set of comparison shopping pages based on the current params
- `GET /comparison_shopping_pages/find`: Show comparison shopping page
- `GET /comparison_shopping_pages/{id}`
- `GET /comparison_shopping_pages/{id}/listings`: Return new or used listings for a comparison shopping page
- `GET /comparison_shopping_pages/{id}/reviews`: View reviews of a comparison shopping page
- `POST /conversations/{conversation_id}/offer`: Make an offer to the other participant in the conversation
- `POST /conversations/{id}/offer`: Make an offer to the other participant in the conversation
- `GET /countries`: Retrieve a list of country codes with corresponding subregions
- `GET /csps`: Returns a set of comparison shopping pages based on the current params
- `GET /csps/categories`
- `GET /csps/find`: Show comparison shopping page
- `GET /csps/{id}`
- `GET /curated_sets/{slug}`
- `GET /currencies/display`: List of supported display currencies for browsing listings
- `GET /currencies/listing`: List of supported listing currencies for shops
- `GET /feedback/{feedback_id}`: Feedback details
- `GET /handpicked/{slug}`: Get results from a handpicked collection
- `GET /listing_conditions`: List of supported product conditions

## Verify

Run `bun test` inside `packages/apisguru-apis-reverb.com-3.0-openapi/`.
