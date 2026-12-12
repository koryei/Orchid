---
name: apisguru-apis-googleapis-com-abusiveexperiencereport-v1-openapi
description: Call the Abusive Experience Report API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-abusiveexperiencereport-v1-openapi. Use when a task mentions Abusive Experience Report API or operations such as abusiveexperiencereport.violatingSites.list, abusiveexperiencereport.sites.get.
---

# Abusive Experience Report API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Abusive Experience Report API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-abusiveexperiencereport-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-abusiveexperiencereport-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://abusiveexperiencereport.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `abusiveexperiencereport.violatingSites.list` — `GET /v1/violatingSites`: Lists sites that are failing in the Abusive Experience Report.
- `abusiveexperiencereport.sites.get` — `GET /v1/{name}`: Gets a site's Abusive Experience Report summary.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-abusiveexperiencereport-v1-openapi/`.
