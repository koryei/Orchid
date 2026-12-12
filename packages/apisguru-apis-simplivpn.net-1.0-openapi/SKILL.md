---
name: apisguru-apis-simplivpn-net-1-0-openapi
description: Call the SimpliVPNAPI API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-simplivpn.net-1.0-openapi. Use when a task mentions SimpliVPNAPI or operations such as DisableUser, EnableUser, Login.
---

# SimpliVPNAPI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SimpliVPNAPI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-simplivpn.net-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-simplivpn.net-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: API key (`Bearer`).

## Operations (7)

- `DisableUser` — `POST /disable-user`: DisableUser
- `EnableUser` — `POST /enable-user`: EnableUser
- `Login` — `POST /login`: Login
- `Register` — `POST /register`: Register
- `GetServerSummaries` — `GET /server-summaries`
- `GetServers` — `GET /servers`
- `UsernameAvailable` — `POST /username-available`: UsernameAvailable

## Verify

Run `bun test` inside `packages/apisguru-apis-simplivpn.net-1.0-openapi/`.
