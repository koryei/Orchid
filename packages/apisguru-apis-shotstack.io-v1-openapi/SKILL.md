---
name: apisguru-apis-shotstack-io-v1-openapi
description: Call the Shotstack API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shotstack.io-v1-openapi. Use when a task mentions Shotstack or operations such as getAssetByRenderId, getAsset, deleteAsset.
---

# Shotstack

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Shotstack API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shotstack.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shotstack.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.shotstack.io/{version}`.
4. Authentication: API key (`DeveloperKey`).

## Operations (5)

- `getAssetByRenderId` — `GET /assets/render/{id}`: Get Asset by Render ID
- `getAsset` — `GET /assets/{id}`: Get Asset
- `deleteAsset` — `DELETE /assets/{id}`: Delete Asset
- `postRender` — `POST /render`: Render Asset
- `getRender` — `GET /render/{id}`: Get Render Status

## Verify

Run `bun test` inside `packages/apisguru-apis-shotstack.io-v1-openapi/`.
