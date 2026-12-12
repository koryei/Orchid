---
name: apisguru-apis-vocadb-net-1-0-openapi
description: Call the VocaDbWeb API (version 1.0, 129 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vocadb.net-1.0-openapi. Use when a task mentions VocaDbWeb or operations such as GET /api/activityEntries, GET /api/albums, POST /api/albums/comments/{commentId}.
---

# VocaDbWeb

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VocaDbWeb API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vocadb.net-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vocadb.net-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 129 shown)

- `GET /api/activityEntries`
- `GET /api/albums`
- `POST /api/albums/comments/{commentId}`
- `DELETE /api/albums/comments/{commentId}`
- `GET /api/albums/names`
- `GET /api/albums/new`
- `GET /api/albums/top`
- `GET /api/albums/{id}`
- `DELETE /api/albums/{id}`
- `GET /api/albums/{id}/comments`
- `POST /api/albums/{id}/comments`
- `GET /api/albums/{id}/reviews`
- `POST /api/albums/{id}/reviews`
- `DELETE /api/albums/{id}/reviews/{reviewId}`
- `GET /api/albums/{id}/tracks`
- `GET /api/albums/{id}/tracks/fields`
- `GET /api/albums/{id}/user-collections`
- `GET /api/artists`
- `POST /api/artists/comments/{commentId}`
- `DELETE /api/artists/comments/{commentId}`
- `GET /api/artists/names`
- `GET /api/artists/{id}`
- `DELETE /api/artists/{id}`
- `GET /api/artists/{id}/comments`
- `POST /api/artists/{id}/comments`

## Verify

Run `bun test` inside `packages/apisguru-apis-vocadb.net-1.0-openapi/`.
