---
name: apisguru-apis-stoplight-io-api-v1-openapi
description: Call the Stoplight API (version api-v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-stoplight.io-api-v1-openapi. Use when a task mentions Stoplight or operations such as POSTversions-publish-anon, GETversions-versionId-export-format, PUTversions-versionId-import.
---

# Stoplight

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Stoplight API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-stoplight.io-api-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-stoplight.io-api-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.stoplight.io/v1`.
4. Authentication: API key (`Authorization`).

## Operations (5)

- `POSTversions-publish-anon` — `POST /versions/publish/anon`: Publish Anonymous
- `GETversions-versionId-export-format` — `GET /versions/{versionId}/export/{format}`: Export
- `PUTversions-versionId-import` — `PUT /versions/{versionId}/import`: Import
- `POSTversions-versionId-publish` — `POST /versions/{versionId}/publish`: Publish
- `PUTversions-versionId-unpublish` — `PUT /versions/{versionId}/unpublish`: Unpublish

## Verify

Run `bun test` inside `packages/apisguru-apis-stoplight.io-api-v1-openapi/`.
