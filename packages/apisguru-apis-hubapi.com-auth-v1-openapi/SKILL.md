---
name: apisguru-apis-hubapi-com-auth-v1-openapi
description: Call the Auth Oauth API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-auth-v1-openapi. Use when a task mentions Auth Oauth or operations such as get-/oauth/v1/access-tokens/{token}get, get-/oauth/v1/refresh-tokens/{token}get, delete-/oauth/v1/refresh-tokens/{token}archive.
---

# Auth Oauth

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Auth Oauth API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-auth-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-auth-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `get-/oauth/v1/access-tokens/{token}get` — `GET /oauth/v1/access-tokens/{token}`
- `get-/oauth/v1/refresh-tokens/{token}get` — `GET /oauth/v1/refresh-tokens/{token}`
- `delete-/oauth/v1/refresh-tokens/{token}archive` — `DELETE /oauth/v1/refresh-tokens/{token}`
- `post-/oauth/v1/tokencreate` — `POST /oauth/v1/token`

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-auth-v1-openapi/`.
