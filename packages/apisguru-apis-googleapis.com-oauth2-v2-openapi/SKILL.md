---
name: apisguru-apis-googleapis-com-oauth2-v2-openapi
description: Call the Google OAuth2 API API (version v2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-oauth2-v2-openapi. Use when a task mentions Google OAuth2 API or operations such as oauth2.tokeninfo, oauth2.userinfo.get, oauth2.userinfo.v2.me.get.
---

# Google OAuth2 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google OAuth2 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-oauth2-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-oauth2-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `oauth2.tokeninfo` — `POST /oauth2/v2/tokeninfo`
- `oauth2.userinfo.get` — `GET /oauth2/v2/userinfo`
- `oauth2.userinfo.v2.me.get` — `GET /userinfo/v2/me`

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-oauth2-v2-openapi/`.
