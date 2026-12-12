---
name: apisguru-apis-googleapis-com-serviceusage-v1-openapi
description: Call the Service Usage API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-serviceusage-v1-openapi. Use when a task mentions Service Usage API or operations such as serviceusage.operations.list, serviceusage.services.get, serviceusage.operations.delete.
---

# Service Usage API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Usage API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-serviceusage-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-serviceusage-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://serviceusage.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `serviceusage.operations.list` — `GET /v1/operations`: Lists operations that match the specified filter in the request.
- `serviceusage.services.get` — `GET /v1/{name}`: Returns the service configuration and enabled state for a given service.
- `serviceusage.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `serviceusage.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `serviceusage.services.disable` — `POST /v1/{name}:disable`: Disable a service so that it can no longer be used with a project.
- `serviceusage.services.enable` — `POST /v1/{name}:enable`: Enable a service so that it can be used with a project.
- `serviceusage.services.list` — `GET /v1/{parent}/services`: List all services available to the specified project, and the current state of those services with…
- `serviceusage.services.batchEnable` — `POST /v1/{parent}/services:batchEnable`: Enable multiple services on a project.
- `serviceusage.services.batchGet` — `GET /v1/{parent}/services:batchGet`: Returns the service configurations and enabled states for a given list of services.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-serviceusage-v1-openapi/`.
