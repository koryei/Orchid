---
name: apisguru-apis-googleapis-com-iap-v1beta1-openapi
description: Call the Cloud Identity-Aware Proxy API API (version v1beta1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-iap-v1beta1-openapi. Use when a task mentions Cloud Identity-Aware Proxy API or operations such as iap.getIamPolicy, iap.setIamPolicy, iap.testIamPermissions.
---

# Cloud Identity-Aware Proxy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Identity-Aware Proxy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-iap-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-iap-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://iap.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `iap.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for an Identity-Aware Proxy protected resource.
- `iap.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy for an Identity-Aware Proxy protected resource.
- `iap.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the Identity-Aware Proxy protected resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-iap-v1beta1-openapi/`.
