---
name: apisguru-apis-googleapis-com-keep-v1-openapi
description: Call the Google Keep API API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-keep-v1-openapi. Use when a task mentions Google Keep API or operations such as keep.notes.list, keep.notes.create, keep.notes.get.
---

# Google Keep API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Keep API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-keep-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-keep-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://keep.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `keep.notes.list` — `GET /v1/notes`: Lists notes.
- `keep.notes.create` — `POST /v1/notes`: Creates a new note.
- `keep.notes.get` — `GET /v1/{name}`: Gets a note.
- `keep.notes.delete` — `DELETE /v1/{name}`: Deletes a note.
- `keep.notes.permissions.batchCreate` — `POST /v1/{parent}/permissions:batchCreate`: Creates one or more permissions on the note.
- `keep.notes.permissions.batchDelete` — `POST /v1/{parent}/permissions:batchDelete`: Deletes one or more permissions on the note.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-keep-v1-openapi/`.
