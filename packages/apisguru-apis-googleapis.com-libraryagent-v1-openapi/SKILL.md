---
name: apisguru-apis-googleapis-com-libraryagent-v1-openapi
description: Call the Library Agent API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-libraryagent-v1-openapi. Use when a task mentions Library Agent API or operations such as libraryagent.shelves.list, libraryagent.shelves.books.get, libraryagent.shelves.books.borrow.
---

# Library Agent API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Library Agent API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-libraryagent-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-libraryagent-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://libraryagent.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `libraryagent.shelves.list` — `GET /v1/shelves`: Lists shelves.
- `libraryagent.shelves.books.get` — `GET /v1/{name}`: Gets a book.
- `libraryagent.shelves.books.borrow` — `POST /v1/{name}:borrow`: Borrow a book from the library.
- `libraryagent.shelves.books.return` — `POST /v1/{name}:return`: Return a book to the library.
- `libraryagent.shelves.books.list` — `GET /v1/{parent}/books`: Lists books in a shelf.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-libraryagent-v1-openapi/`.
