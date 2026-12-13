---
name: apisguru-apis-googleapis-com-firebasedatabase-v1beta-openapi
description: Call the Firebase Realtime Database API API (version v1beta, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebasedatabase-v1beta-openapi. Use when a task mentions Firebase Realtime Database API or operations such as firebasedatabase.projects.locations.instances.get, firebasedatabase.projects.locations.instances.delete, firebasedatabase.projects.locations.instances.disable.
---

# Firebase Realtime Database API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase Realtime Database API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebasedatabase-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebasedatabase-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebasedatabase.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `firebasedatabase.projects.locations.instances.get` — `GET /v1beta/{name}`: Gets the DatabaseInstance identified by the specified resource name.
- `firebasedatabase.projects.locations.instances.delete` — `DELETE /v1beta/{name}`: Marks a DatabaseInstance to be deleted.
- `firebasedatabase.projects.locations.instances.disable` — `POST /v1beta/{name}:disable`: Disables a DatabaseInstance.
- `firebasedatabase.projects.locations.instances.reenable` — `POST /v1beta/{name}:reenable`: Enables a DatabaseInstance.
- `firebasedatabase.projects.locations.instances.undelete` — `POST /v1beta/{name}:undelete`: Restores a DatabaseInstance that was previously marked to be deleted.
- `firebasedatabase.projects.locations.instances.list` — `GET /v1beta/{parent}/instances`: Lists each DatabaseInstance associated with the specified parent project.
- `firebasedatabase.projects.locations.instances.create` — `POST /v1beta/{parent}/instances`: Requests that a new DatabaseInstance be created.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebasedatabase-v1beta-openapi/`.
