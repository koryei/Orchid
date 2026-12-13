---
name: apisguru-apis-googleapis-com-cloudasset-v1beta1-openapi
description: Call the Cloud Asset API API (version v1beta1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudasset-v1beta1-openapi. Use when a task mentions Cloud Asset API or operations such as cloudasset.projects.operations.get, cloudasset.projects.batchGetAssetsHistory, cloudasset.projects.exportAssets.
---

# Cloud Asset API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Asset API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudasset-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudasset-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudasset.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `cloudasset.projects.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `cloudasset.projects.batchGetAssetsHistory` — `GET /v1beta1/{parent}:batchGetAssetsHistory`: Batch gets the update history of assets that overlap a time window.
- `cloudasset.projects.exportAssets` — `POST /v1beta1/{parent}:exportAssets`: Exports assets with time and resource types to a given Cloud Storage location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudasset-v1beta1-openapi/`.
