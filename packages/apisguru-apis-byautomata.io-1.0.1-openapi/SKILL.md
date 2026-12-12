---
name: apisguru-apis-byautomata-io-1-0-1-openapi
description: Call the Automata Market Intelligence API API (version 1.0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-byautomata.io-1.0.1-openapi. Use when a task mentions Automata Market Intelligence API or operations such as GET /contentpro-search, POST /contentpro-similar-text, GET /search.
---

# Automata Market Intelligence API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Automata Market Intelligence API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-byautomata.io-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-byautomata.io-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.byautomata.io`.
4. Authentication: API key (`apikey`).

## Operations (4)

- `GET /contentpro-search`: Send search terms to receive the most relevant articles and companies.
- `POST /contentpro-similar-text`: The /contentpro-similar-text endpoint accepts and arbitrary piece of text and returns similar…
- `GET /search`: Send search terms to receive the most relevant companies along with text snippets.
- `GET /similar`: Send a company website to receive a list of companies related to them.

## Verify

Run `bun test` inside `packages/apisguru-apis-byautomata.io-1.0.1-openapi/`.
