---
name: apisguru-apis-fungenerators-com-random-facts-1-5-openapi
description: Call the Facts API API (version 1.5, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-random-facts-1.5-openapi. Use when a task mentions Facts API or operations such as GET /fact, PUT /fact, DELETE /fact.
---

# Facts API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Facts API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-random-facts-1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-random-facts-1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (12)

- `GET /fact`: Get a Fact belonging to the id.
- `PUT /fact`: Add a Fact entry to the database (private collection).
- `DELETE /fact`: Delete a Fact entry identified by the id.
- `GET /fact/categories`: Get a random Fact.
- `GET /fact/fod`: Get fact of the day for the given category.
- `GET /fact/fod/categories`: Get the list of supported fact of the day categories.
- `GET /fact/numbers`: Get a random fact about a number
- `GET /fact/onthisday/born`: Returns a random ( famous/ relatively famous ) person born on a given day and month
- `GET /fact/onthisday/died`: Returns a random ( famous/ relatively famous ) person died on a given day and month
- `GET /fact/onthisday/event`: Returns a random ( famous/ relatively famous ) historic event on a given day and month
- `GET /fact/random`: Get a random Fact for a given category(optional) and subcategory(optional).
- `GET /fact/search`: Search for random Fact which has the text in the query, for a given category(optional) and…

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-random-facts-1.5-openapi/`.
