---
name: apisguru-apis-googleapis-com-indexing-v3-openapi
description: Call the Web Search Indexing API API (version v3, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-indexing-v3-openapi. Use when a task mentions Web Search Indexing API or operations such as indexing.urlNotifications.getMetadata, indexing.urlNotifications.publish.
---

# Web Search Indexing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Web Search Indexing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-indexing-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-indexing-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://indexing.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `indexing.urlNotifications.getMetadata` — `GET /v3/urlNotifications/metadata`: Gets metadata about a Web Document.
- `indexing.urlNotifications.publish` — `POST /v3/urlNotifications:publish`: Notifies that a URL has been updated or deleted.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-indexing-v3-openapi/`.
