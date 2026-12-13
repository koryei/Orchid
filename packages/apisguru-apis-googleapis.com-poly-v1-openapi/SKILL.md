---
name: apisguru-apis-googleapis-com-poly-v1-openapi
description: Call the Poly API API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-poly-v1-openapi. Use when a task mentions Poly API or operations such as poly.assets.list, poly.assets.get, poly.users.assets.list.
---

# Poly API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Poly API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-poly-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-poly-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://poly.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `poly.assets.list` — `GET /v1/assets`: Lists all public, remixable assets.
- `poly.assets.get` — `GET /v1/{name}`: Returns detailed information about an asset given its name.
- `poly.users.assets.list` — `GET /v1/{name}/assets`: Lists assets authored by the given user.
- `poly.users.likedassets.list` — `GET /v1/{name}/likedassets`: Lists assets that the user has liked.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-poly-v1-openapi/`.
