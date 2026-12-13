---
name: apisguru-apis-googleapis-com-cloudasset-v1p1beta1-openapi
description: Call the Cloud Asset API API (version v1p1beta1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudasset-v1p1beta1-openapi. Use when a task mentions Cloud Asset API or operations such as cloudasset.iamPolicies.searchAll, cloudasset.resources.searchAll.
---

# Cloud Asset API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Asset API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudasset-v1p1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudasset-v1p1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudasset.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `cloudasset.iamPolicies.searchAll` — `GET /v1p1beta1/{scope}/iamPolicies:searchAll`: Searches all the IAM policies within a given accessible Resource Manager scope…
- `cloudasset.resources.searchAll` — `GET /v1p1beta1/{scope}/resources:searchAll`: Searches all the resources within a given accessible Resource Manager scope…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudasset-v1p1beta1-openapi/`.
