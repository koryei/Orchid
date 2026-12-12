---
name: apisguru-apis-npr-org-authorization-2-swagger
description: Call the NPR Authorization Service API (version 2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-npr.org-authorization-2-swagger. Use when a task mentions NPR Authorization Service or operations such as generateDeviceCode, createToken, revokeToken.
---

# NPR Authorization Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NPR Authorization Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-npr.org-authorization-2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-npr.org-authorization-2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://authorization.api.npr.org`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (3)

- `generateDeviceCode` — `POST /v2/device`: Initiate an OAuth2 login flow for limited input devices
- `createToken` — `POST /v2/token`: Create a new OAuth2 access token
- `revokeToken` — `POST /v2/token/revoke`: Revoke an existing OAuth2 access token

## Verify

Run `bun test` inside `packages/apisguru-apis-npr.org-authorization-2-swagger/`.
