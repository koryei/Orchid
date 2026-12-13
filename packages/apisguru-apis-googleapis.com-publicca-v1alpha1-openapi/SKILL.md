---
name: apisguru-apis-googleapis-com-publicca-v1alpha1-openapi
description: Call the Public Certificate Authority API API (version v1alpha1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-publicca-v1alpha1-openapi. Use when a task mentions Public Certificate Authority API or operations such as publicca.projects.locations.externalAccountKeys.create.
---

# Public Certificate Authority API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Public Certificate Authority API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-publicca-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-publicca-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://publicca.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (1)

- `publicca.projects.locations.externalAccountKeys.create` — `POST /v1alpha1/{parent}/externalAccountKeys`: Creates a new ExternalAccountKey bound to the project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-publicca-v1alpha1-openapi/`.
