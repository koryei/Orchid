---
name: apisguru-apis-azure-com-appconfiguration-1-0-swagger
description: Call the Azure App Configuration API (version 1.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-appconfiguration-1.0-swagger. Use when a task mentions Azure App Configuration or operations such as GetKeys, CheckKeys, GetKeyValues.
---

# Azure App Configuration

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure App Configuration API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-appconfiguration-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-appconfiguration-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `GetKeys` — `GET /keys`: Gets a list of keys.
- `CheckKeys` — `HEAD /keys`: Requests the headers and status of the given resource.
- `GetKeyValues` — `GET /kv`: Gets a list of key-values.
- `CheckKeyValues` — `HEAD /kv`: Requests the headers and status of the given resource.
- `GetKeyValue` — `GET /kv/{key}`: Gets a single key-value.
- `PutKeyValue` — `PUT /kv/{key}`: Creates a key-value.
- `DeleteKeyValue` — `DELETE /kv/{key}`: Deletes a key-value.
- `CheckKeyValue` — `HEAD /kv/{key}`: Requests the headers and status of the given resource.
- `GetLabels` — `GET /labels`: Gets a list of labels.
- `CheckLabels` — `HEAD /labels`: Requests the headers and status of the given resource.
- `PutLock` — `PUT /locks/{key}`: Locks a key-value.
- `DeleteLock` — `DELETE /locks/{key}`: Unlocks a key-value.
- `GetRevisions` — `GET /revisions`: Gets a list of key-value revisions.
- `CheckRevisions` — `HEAD /revisions`: Requests the headers and status of the given resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-appconfiguration-1.0-swagger/`.
