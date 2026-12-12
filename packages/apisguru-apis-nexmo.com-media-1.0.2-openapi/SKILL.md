---
name: apisguru-apis-nexmo-com-media-1-0-2-openapi
description: Call the Media API API (version 1.0.2, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-media-1.0.2-openapi. Use when a task mentions Media API or operations such as list-and-search-media-items, delete-a-media-item, retrieve-a-media-item.
---

# Media API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Media API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-media-1.0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-media-1.0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v3/media`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `list-and-search-media-items` — `GET /`: List and search media items
- `delete-a-media-item` — `DELETE /:id`: Delete a media item
- `retrieve-a-media-item` — `GET /:id/info`: Retrieve a media item
- `update-a-media-item` — `PUT /:id/info`: Update a media item

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-media-1.0.2-openapi/`.
