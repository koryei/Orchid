---
name: apisguru-apis-googleapis-com-apikeys-v2-openapi
description: Call the API Keys API API (version v2, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-apikeys-v2-openapi. Use when a task mentions API Keys API or operations such as apikeys.keys.lookupKey, apikeys.projects.locations.keys.get, apikeys.projects.locations.keys.delete.
---

# API Keys API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Keys API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-apikeys-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-apikeys-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apikeys.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `apikeys.keys.lookupKey` — `GET /v2/keys:lookupKey`: Find the parent project and resource name of the API key that matches the key string in the request.
- `apikeys.projects.locations.keys.get` — `GET /v2/{name}`: Gets the metadata for an API key.
- `apikeys.projects.locations.keys.delete` — `DELETE /v2/{name}`: Deletes an API key.
- `apikeys.projects.locations.keys.patch` — `PATCH /v2/{name}`: Patches the modifiable fields of an API key.
- `apikeys.projects.locations.keys.getKeyString` — `GET /v2/{name}/keyString`: Get the key string for an API key.
- `apikeys.projects.locations.keys.undelete` — `POST /v2/{name}:undelete`: Undeletes an API key which was deleted within 30 days.
- `apikeys.projects.locations.keys.list` — `GET /v2/{parent}/keys`: Lists the API keys owned by a project.
- `apikeys.projects.locations.keys.create` — `POST /v2/{parent}/keys`: Creates a new API key.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-apikeys-v2-openapi/`.
