---
name: apisguru-apis-googleapis-com-advisorynotifications-v1-openapi
description: Call the Advisory Notifications API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-advisorynotifications-v1-openapi. Use when a task mentions Advisory Notifications API or operations such as advisorynotifications.projects.locations.notifications.get, advisorynotifications.organizations.locations.updateSettings, advisorynotifications.projects.locations.notifications.list.
---

# Advisory Notifications API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Advisory Notifications API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-advisorynotifications-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-advisorynotifications-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://advisorynotifications.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `advisorynotifications.projects.locations.notifications.get` — `GET /v1/{name}`: Gets a notification.
- `advisorynotifications.organizations.locations.updateSettings` — `PATCH /v1/{name}`: Update notification settings.
- `advisorynotifications.projects.locations.notifications.list` — `GET /v1/{parent}/notifications`: Lists notifications under a given parent.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-advisorynotifications-v1-openapi/`.
