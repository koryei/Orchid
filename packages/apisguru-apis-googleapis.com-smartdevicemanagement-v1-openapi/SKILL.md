---
name: apisguru-apis-googleapis-com-smartdevicemanagement-v1-openapi
description: Call the Smart Device Management API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi. Use when a task mentions Smart Device Management API or operations such as smartdevicemanagement.enterprises.structures.rooms.get, smartdevicemanagement.enterprises.devices.executeCommand, smartdevicemanagement.enterprises.devices.list.
---

# Smart Device Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Smart Device Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://smartdevicemanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `smartdevicemanagement.enterprises.structures.rooms.get` — `GET /v1/{name}`: Gets a room managed by the enterprise.
- `smartdevicemanagement.enterprises.devices.executeCommand` — `POST /v1/{name}:executeCommand`: Executes a command to device managed by the enterprise.
- `smartdevicemanagement.enterprises.devices.list` — `GET /v1/{parent}/devices`: Lists devices managed by the enterprise.
- `smartdevicemanagement.enterprises.structures.rooms.list` — `GET /v1/{parent}/rooms`: Lists rooms managed by the enterprise.
- `smartdevicemanagement.enterprises.structures.list` — `GET /v1/{parent}/structures`: Lists structures managed by the enterprise.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-smartdevicemanagement-v1-openapi/`.
