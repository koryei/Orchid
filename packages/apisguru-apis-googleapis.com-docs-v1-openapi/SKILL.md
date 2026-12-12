---
name: apisguru-apis-googleapis-com-docs-v1-openapi
description: Call the Google Docs API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-docs-v1-openapi. Use when a task mentions Google Docs API or operations such as docs.documents.create, docs.documents.get, docs.documents.batchUpdate.
---

# Google Docs API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Docs API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-docs-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-docs-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://docs.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `docs.documents.create` — `POST /v1/documents`: Creates a blank document using the title given in the request.
- `docs.documents.get` — `GET /v1/documents/{documentId}`: Gets the latest version of the specified document.
- `docs.documents.batchUpdate` — `POST /v1/documents/{documentId}:batchUpdate`: Applies one or more updates to the document.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-docs-v1-openapi/`.
