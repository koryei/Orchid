---
name: apisguru-apis-versioneye-com-v1-openapi
description: Call the API V1 API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-versioneye.com-v1-openapi. Use when a task mentions API V1 or operations such as GET /api/v1/scans, GET /api/v1/scans/{id}, GET /api/v1/scans/{id}/files/{fileid}.
---

# API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-versioneye.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-versioneye.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://{defaultHost}`.
4. Authentication: API key (`apikey`).

## Operations (3)

- `GET /api/v1/scans`: Retrieves all scans
- `GET /api/v1/scans/{id}`: Retrieves a project scan result
- `GET /api/v1/scans/{id}/files/{file_id}`: Retrieves a file object, containing information about dependencies in the file

## Verify

Run `bun test` inside `packages/apisguru-apis-versioneye.com-v1-openapi/`.
