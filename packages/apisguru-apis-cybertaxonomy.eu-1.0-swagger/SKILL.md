---
name: apisguru-apis-cybertaxonomy-eu-1-0-swagger
description: Call the EU BON UTIS API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cybertaxonomy.eu-1.0-swagger. Use when a task mentions EU BON UTIS or operations such as capabilities, search.
---

# EU BON UTIS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EU BON UTIS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cybertaxonomy.eu-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cybertaxonomy.eu-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cybertaxonomy.eu/eu-bon/utis/1.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `capabilities` — `GET /capabilities`: capabilities
- `search` — `GET /search`: search

## Verify

Run `bun test` inside `packages/apisguru-apis-cybertaxonomy.eu-1.0-swagger/`.
