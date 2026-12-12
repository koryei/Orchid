---
name: apisguru-apis-vtex-local-headless-cms-api-0-31-2-openapi
description: Call the VTEX Headless CMS API (version 0.31.2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-headless-cms-api-0.31.2-openapi. Use when a task mentions VTEX Headless CMS or operations such as GetAllContentTypes, GetPagesbyContentType, GetCMSpage.
---

# VTEX Headless CMS

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VTEX Headless CMS API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-headless-cms-api-0.31.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-headless-cms-api-0.31.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GetAllContentTypes` — `GET /_v/cms/api/{builderId}/`: Get all Content Types
- `GetPagesbyContentType` — `GET /_v/cms/api/{builderId}/{content-type}`: Get all CMS pages by Content Type
- `GetCMSpage` — `GET /_v/cms/api/{builderId}/{content-type}/{document-id}/`: Get CMS page

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-headless-cms-api-0.31.2-openapi/`.
