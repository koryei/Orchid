---
name: apisguru-apis-xero-com-xero-assets-2-9-4-openapi
description: Call the Xero Assets API API (version 2.9.4, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-xero.com-xeroassets-2.9.4-openapi. Use when a task mentions Xero Assets API or operations such as getAssetTypes, createAssetType, getAssets.
---

# Xero Assets API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Xero Assets API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-xero.com-xero_assets-2.9.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-xero.com-xero_assets-2.9.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.xero.com/assets.xro/1.0`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (6)

- `getAssetTypes` — `GET /AssetTypes`: searches fixed asset types
- `createAssetType` — `POST /AssetTypes`: adds a fixed asset type
- `getAssets` — `GET /Assets`: searches fixed asset
- `createAsset` — `POST /Assets`: adds a fixed asset
- `getAssetById` — `GET /Assets/{id}`: Retrieves fixed asset by id
- `getAssetSettings` — `GET /Settings`: searches fixed asset settings

## Verify

Run `bun test` inside `packages/apisguru-apis-xero.com-xero_assets-2.9.4-openapi/`.
