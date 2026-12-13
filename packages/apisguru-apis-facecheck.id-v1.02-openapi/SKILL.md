---
name: apisguru-apis-facecheck-id-v1-02-openapi
description: Call the Facial Recognition Reverse Image Face Search API API (version v1.02, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-facecheck.id-v1.02-openapi. Use when a task mentions Facial Recognition Reverse Image Face Search API or operations such as POST /api/deletepic, POST /api/info, POST /api/search.
---

# Facial Recognition Reverse Image Face Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Facial Recognition Reverse Image Face Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-facecheck.id-v1.02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-facecheck.id-v1.02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`Bearer`).

## Operations (4)

- `POST /api/delete_pic`: Remove an image from a search request
- `POST /api/info`: Returns remaining search credits, search engine online status, and number of indexed faces
- `POST /api/search`
- `POST /api/upload_pic`

## Verify

Run `bun test` inside `packages/apisguru-apis-facecheck.id-v1.02-openapi/`.
