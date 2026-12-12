---
name: apisguru-apis-googleapis-com-kmsinventory-v1-openapi
description: Call the KMS Inventory API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-kmsinventory-v1-openapi. Use when a task mentions KMS Inventory API or operations such as kmsinventory.projects.locations.keyRings.cryptoKeys.getProtectedResourcesSummary, kmsinventory.projects.cryptoKeys.list, kmsinventory.organizations.protectedResources.search.
---

# KMS Inventory API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KMS Inventory API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-kmsinventory-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-kmsinventory-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://kmsinventory.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `kmsinventory.projects.locations.keyRings.cryptoKeys.getProtectedResourcesSummary` — `GET /v1/{name}/protectedResourcesSummary`: Returns aggregate information about the resources protected by the given Cloud KMS CryptoKey.
- `kmsinventory.projects.cryptoKeys.list` — `GET /v1/{parent}/cryptoKeys`: Returns cryptographic keys managed by Cloud KMS in a given Cloud project.
- `kmsinventory.organizations.protectedResources.search` — `GET /v1/{scope}/protectedResources:search`: Returns metadata about the resources protected by the given Cloud KMS CryptoKey in the given Cloud…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-kmsinventory-v1-openapi/`.
