---
name: apisguru-apis-googleapis-com-fcmdata-v1beta1-openapi
description: Call the Firebase Cloud Messaging Data API API (version v1beta1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi. Use when a task mentions Firebase Cloud Messaging Data API or operations such as fcmdata.projects.androidApps.deliveryData.list.
---

# Firebase Cloud Messaging Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase Cloud Messaging Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://fcmdata.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `fcmdata.projects.androidApps.deliveryData.list` — `GET /v1beta1/{parent}/deliveryData`: List aggregate delivery data for the given Android application.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi/`.
