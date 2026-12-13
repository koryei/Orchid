---
name: apisguru-apis-fungenerators-com-trivia-1-5-swagger
description: Call the Fun Generators API API (version 1.5, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-trivia-1.5-swagger. Use when a task mentions Fun Generators API or operations such as GET /trivia, PUT /trivia, DELETE /trivia.
---

# Fun Generators API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fun Generators API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-trivia-1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-trivia-1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (6)

- `GET /trivia`: Get a Trivia entry for a given id.
- `PUT /trivia`: Create a random Trivia entry.
- `DELETE /trivia`: Create a random Trivia entry.
- `GET /trivia/categories`: Get a random Trivia.
- `GET /trivia/random`: Get a random trivia for a given category(optional)
- `GET /trivia/search`: Search for random trivia which has the text in the query, for a given category(optional).

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-trivia-1.5-swagger/`.
