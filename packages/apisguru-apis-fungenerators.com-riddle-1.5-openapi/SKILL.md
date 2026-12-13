---
name: apisguru-apis-fungenerators-com-riddle-1-5-openapi
description: Call the Fun Generators API API (version 1.5, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-riddle-1.5-openapi. Use when a task mentions Fun Generators API or operations such as GET /riddle, PUT /riddle, POST /riddle.
---

# Fun Generators API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fun Generators API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-riddle-1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-riddle-1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (6)

- `GET /riddle`: Get a Riddle entry for a given id.
- `PUT /riddle`: Create a random Riddle entry.
- `POST /riddle`: Create a random Riddle entry.
- `DELETE /riddle`: Create a random Riddle entry.
- `GET /riddle/random`: Get a random riddle for a given category(optional)
- `GET /riddle/search`: Search for random riddle which has the text in the query, for a given category(optional).

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-riddle-1.5-openapi/`.
