---
name: apisguru-apis-notion-com-1-0-0-openapi
description: Call the Notion API API (version 1.0.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-notion.com-1.0.0-openapi. Use when a task mentions Notion API or operations such as retrieveABlock, deleteABlock, updateABlock.
---

# Notion API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Notion API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-notion.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-notion.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.notion.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `retrieveABlock` — `GET /v1/blocks/{id}`: Retrieve a block
- `deleteABlock` — `DELETE /v1/blocks/{id}`: Delete a block
- `updateABlock` — `PATCH /v1/blocks/{id}`: Update a block
- `retrieveBlockChildren` — `GET /v1/blocks/{id}/children`: Retrieve block children
- `appendBlockChildren` — `PATCH /v1/blocks/{id}/children`: Append block children
- `retrieveComments` — `GET /v1/comments`: Retrieve comments
- `retrieveADatabase` — `GET /v1/databases/{id}`: Retrieve a database
- `updateADatabase` — `PATCH /v1/databases/{id}`: Update a database
- `queryADatabase` — `POST /v1/databases/{id}/query`: Query a database
- `retrieveAPage` — `GET /v1/pages/{id}`: Retrieve a Page
- `updatePageProperties` — `PATCH /v1/pages/{id}`: Update Page properties
- `retrieveAPagePropertyItem` — `GET /v1/pages/{page_id}/properties/{property_id}`: Retrieve a Page Property Item
- `retrieveAUser` — `GET /v1/users/{id}`: Retrieve a user

## Verify

Run `bun test` inside `packages/apisguru-apis-notion.com-1.0.0-openapi/`.
