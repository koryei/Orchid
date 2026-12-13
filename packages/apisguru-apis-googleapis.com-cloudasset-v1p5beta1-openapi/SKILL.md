---
name: apisguru-apis-googleapis-com-cloudasset-v1p5beta1-openapi
description: Call the Cloud Asset API API (version v1p5beta1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi. Use when a task mentions Cloud Asset API or operations such as cloudasset.assets.list.
---

# Cloud Asset API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Asset API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudasset.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `cloudasset.assets.list` — `GET /v1p5beta1/{parent}/assets`: Lists assets with time and resource types and returns paged results in response.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi/`.
