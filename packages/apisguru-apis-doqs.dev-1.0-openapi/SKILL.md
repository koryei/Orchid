---
name: apisguru-apis-doqs-dev-1-0-openapi
description: Call the doqs.dev PDF filling API API (version 1.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-doqs.dev-1.0-openapi. Use when a task mentions doqs.dev PDF filling API or operations such as listtemplatesdesignertemplatesget, createtemplatedesignertemplatespost, previewdesignertemplatespreviewpost.
---

# doqs.dev PDF filling API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the doqs.dev PDF filling API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-doqs.dev-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-doqs.dev-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.doqs.dev/v1`.
4. Authentication: API key (`apiKeyAuth`).

## Operations (14)

- `listtemplatesdesignertemplatesget` — `GET /designer/templates`: List Templates
- `createtemplatedesignertemplatespost` — `POST /designer/templates`: Create Template
- `previewdesignertemplatespreviewpost` — `POST /designer/templates/preview`: Preview
- `listtemplatesdesignertemplatesidget` — `GET /designer/templates/{id}`: List Templates
- `updatetemplatedesignertemplatesidput` — `PUT /designer/templates/{id}`: Update Template
- `deletedesignertemplatesiddelete` — `DELETE /designer/templates/{id}`: Delete
- `generatepdfdesignertemplatesidgeneratepost` — `POST /designer/templates/{id}/generate`: Generate Pdf
- `list` — `GET /templates`: List
- `create` — `POST /templates`: Create
- `get` — `GET /templates/{id}`: Get Template
- `update` — `PUT /templates/{id}`: Update
- `deletetemplatesiddelete` — `DELETE /templates/{id}`: Delete
- `getfiletemplatesidfileget` — `GET /templates/{id}/file`: Get File
- `fill` — `POST /templates/{id}/fill`: Fill

## Verify

Run `bun test` inside `packages/apisguru-apis-doqs.dev-1.0-openapi/`.
