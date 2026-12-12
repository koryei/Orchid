---
name: apisguru-apis-isbndb-com-1-0-1-swagger
description: Call the ISBNdb API API (version 1.0.1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-isbndb.com-1.0.1-swagger. Use when a task mentions ISBNdb API or operations such as GET /author/{name}, GET /authors/{query}, GET /book/{isbn}.
---

# ISBNdb API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ISBNdb API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-isbndb.com-1.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-isbndb.com-1.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.isbndb.com`.
4. Authentication: API key (`apikey`).

## Operations (10)

- `GET /author/{name}`: Gets author details
- `GET /authors/{query}`: Search authors
- `GET /book/{isbn}`: Gets book details
- `GET /books/{query}`: Search books
- `GET /publisher/{name}`: Gets publisher details
- `GET /publishers/{query}`: Search publishers
- `GET /search`: Search all ISBNDB databases
- `GET /stats`: Gets status on the ISBNDB Database
- `GET /subject/{name}`: Gets subject details
- `GET /subjects/{query}`: Search subjects

## Verify

Run `bun test` inside `packages/apisguru-apis-isbndb.com-1.0.1-swagger/`.
