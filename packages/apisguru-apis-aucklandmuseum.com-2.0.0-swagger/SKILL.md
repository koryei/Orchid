---
name: apisguru-apis-aucklandmuseum-com-2-0-0-swagger
description: Call the Auckland Museum API API (version 2.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-aucklandmuseum.com-2.0.0-swagger. Use when a task mentions Auckland Museum API or operations such as get media, get subject, get search.
---

# Auckland Museum API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Auckland Museum API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-aucklandmuseum.com-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-aucklandmuseum.com-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.aucklandmuseum.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `get media` — `GET /id/media/{path}`: Retrieve media associated with Collections and Cenotaph subjects in Auckland Museum
- `get subject` — `GET /id/{identifier}`: Explore details about a given subject node
- `get search` — `GET /search/{index}/{operation}`: Perform simple search queries over Auckland Museum Collections and Cenotaph data
- `post search` — `POST /search/{index}/{operation}`: Perform complex search queries over Auckland Museum Collections and Cenotaph data
- `get sparql` — `GET /sparql`: Auckland Museum SPARQL endpoint
- `post sparql` — `POST /sparql`: Auckland Museum SPARQL endpoint

## Verify

Run `bun test` inside `packages/apisguru-apis-aucklandmuseum.com-2.0.0-swagger/`.
