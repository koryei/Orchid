---
name: apisguru-apis-deutschebahn-com-betriebsstellen-v1-swagger
description: Call the Betriebsstellen API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deutschebahn.com-betriebsstellen-v1-swagger. Use when a task mentions Betriebsstellen or operations such as GET /betriebsstellen, GET /betriebsstellen/{abbrev}.
---

# Betriebsstellen

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Betriebsstellen API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deutschebahn.com-betriebsstellen-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deutschebahn.com-betriebsstellen-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deutschebahn.com/betriebsstellen/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /betriebsstellen`: Get information of stations matching a given text
- `GET /betriebsstellen/{abbrev}`: Get information about a specific station or stop by abbrevation

## Verify

Run `bun test` inside `packages/apisguru-apis-deutschebahn.com-betriebsstellen-v1-swagger/`.
