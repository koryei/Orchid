---
name: apisguru-apis-googleapis-com-versionhistory-v1-openapi
description: Call the versionhistory.googleapis.com API API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-versionhistory-v1-openapi. Use when a task mentions versionhistory.googleapis.com API or operations such as versionhistory.platforms.channels.list, versionhistory.platforms.list, versionhistory.platforms.channels.versions.releases.list.
---

# versionhistory.googleapis.com API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the versionhistory.googleapis.com API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-versionhistory-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-versionhistory-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://versionhistory.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `versionhistory.platforms.channels.list` — `GET /v1/{parent}/channels`: Returns list of channels that are available for a given platform.
- `versionhistory.platforms.list` — `GET /v1/{parent}/platforms`: Returns list of platforms that are available for a given product.
- `versionhistory.platforms.channels.versions.releases.list` — `GET /v1/{parent}/releases`: Returns list of releases of the given version.
- `versionhistory.platforms.channels.versions.list` — `GET /v1/{parent}/versions`: Returns list of version for the given platform/channel.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-versionhistory-v1-openapi/`.
