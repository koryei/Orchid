---
name: apisguru-apis-googleapis-com-groupssettings-v1-openapi
description: Call the Groups Settings API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-groupssettings-v1-openapi. Use when a task mentions Groups Settings API or operations such as groupsSettings.groups.get, groupsSettings.groups.update, groupsSettings.groups.patch.
---

# Groups Settings API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Groups Settings API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-groupssettings-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-groupssettings-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/groups/v1/groups`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `groupsSettings.groups.get` — `GET /{groupUniqueId}`: Gets one resource by id.
- `groupsSettings.groups.update` — `PUT /{groupUniqueId}`: Updates an existing resource.
- `groupsSettings.groups.patch` — `PATCH /{groupUniqueId}`: Updates an existing resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-groupssettings-v1-openapi/`.
