---
name: apisguru-apis-googleapis-com-dfareporting-v3-5-openapi
description: Call the Campaign Manager 360 API API (version v3.5, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dfareporting-v3.5-openapi. Use when a task mentions Campaign Manager 360 API or operations such as dfareporting.media.upload.
---

# Campaign Manager 360 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Campaign Manager 360 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dfareporting-v3.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dfareporting-v3.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dfareporting.googleapis.com/dfareporting/v3.5`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `dfareporting.media.upload` — `POST /userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets`: Inserts a new creative asset.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dfareporting-v3.5-openapi/`.
