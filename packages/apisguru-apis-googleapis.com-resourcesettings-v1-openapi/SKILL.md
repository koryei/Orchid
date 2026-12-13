---
name: apisguru-apis-googleapis-com-resourcesettings-v1-openapi
description: Call the Resource Settings API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-resourcesettings-v1-openapi. Use when a task mentions Resource Settings API or operations such as resourcesettings.projects.settings.get, resourcesettings.projects.settings.patch, resourcesettings.projects.settings.list.
---

# Resource Settings API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Resource Settings API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-resourcesettings-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-resourcesettings-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://resourcesettings.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `resourcesettings.projects.settings.get` — `GET /v1/{name}`: Returns a specified setting.
- `resourcesettings.projects.settings.patch` — `PATCH /v1/{name}`: Updates a specified setting.
- `resourcesettings.projects.settings.list` — `GET /v1/{parent}/settings`: Lists all the settings that are available on the Cloud resource parent.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-resourcesettings-v1-openapi/`.
