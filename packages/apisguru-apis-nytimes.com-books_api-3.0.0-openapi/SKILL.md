---
name: apisguru-apis-nytimes-com-books-api-3-0-0-openapi
description: Call the Books API API (version 3.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-booksapi-3.0.0-openapi. Use when a task mentions Books API or operations such as GETlists-format, GETlists-best-sellers-history-json, GETlists-names-format.
---

# Books API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Books API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-books_api-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-books_api-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nytimes.com/svc/books/v3`.
4. Authentication: API key (`api-key`).

## Operations (6)

- `GETlists-format` — `GET /lists.{format}`: Best Seller List
- `GETlists-best-sellers-history-json` — `GET /lists/best-sellers/history.json`: Best Seller History List
- `GETlists-names-format` — `GET /lists/names.{format}`: Best Seller List Names
- `GETlists-overview-format` — `GET /lists/overview.{format}`: Best Seller List Overview
- `GETlists-date-list-json` — `GET /lists/{date}/{list}.json`: Best Seller List by Date
- `GETreviews-format` — `GET /reviews.{format}`: Reviews

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-books_api-3.0.0-openapi/`.
