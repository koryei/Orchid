---
name: apisguru-apis-wordassociations-net-1-0-swagger
description: Call the Word Associations API API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wordassociations.net-1.0-swagger. Use when a task mentions Word Associations API or operations such as GET /json/search, POST /json/search.
---

# Word Associations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Word Associations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wordassociations.net-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wordassociations.net-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.wordassociations.net/associations/v1.0`.
4. Authentication: API key (`internalApiKey`).

## Operations (2)

- `GET /json/search`: Gets associations with the given word or phrase.
- `POST /json/search`: Gets associations with the given word or phrase.

## Verify

Run `bun test` inside `packages/apisguru-apis-wordassociations.net-1.0-swagger/`.
