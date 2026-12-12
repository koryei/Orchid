---
name: apisguru-apis-randomlovecraft-com-1-0-openapi
description: Call the Random Lovecraft API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-randomlovecraft.com-1.0-openapi. Use when a task mentions Random Lovecraft or operations such as get-books, get-sentences-from-book, get-sentences.
---

# Random Lovecraft

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Random Lovecraft API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-randomlovecraft.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-randomlovecraft.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://randomlovecraft.com/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `get-books` — `GET /books`: List all books
- `get-sentences-from-book` — `GET /books/{id}/sentences`: Random sentences from a specific book
- `get-sentences` — `GET /sentences`: A random sentence
- `get-specific-sentence` — `GET /sentences/{id}`: A specific sentence

## Verify

Run `bun test` inside `packages/apisguru-apis-randomlovecraft.com-1.0-openapi/`.
