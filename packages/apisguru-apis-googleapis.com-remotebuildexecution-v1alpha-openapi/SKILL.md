---
name: apisguru-apis-googleapis-com-remotebuildexecution-v1alpha-449c4
description: Call the Remote Build Execution API API (version v1alpha, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi. Use when a task mentions Remote Build Execution API or operations such as remotebuildexecution.projects.operations.get, remotebuildexecution.projects.instances.workerpools.delete, remotebuildexecution.projects.instances.workerpools.patch.
---

# Remote Build Execution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Remote Build Execution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://admin-remotebuildexecution.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `remotebuildexecution.projects.operations.get` — `GET /v1alpha/{name}`: Gets the latest state of a long-running operation.
- `remotebuildexecution.projects.instances.workerpools.delete` — `DELETE /v1alpha/{name}`: Deletes the specified worker pool.
- `remotebuildexecution.projects.instances.workerpools.patch` — `PATCH /v1alpha/{name}`: Updates an existing worker pool with a specified size and/or configuration.
- `remotebuildexecution.projects.instances.testNotify` — `POST /v1alpha/{name}:testNotify`: Sends a test notification to the specified instance.
- `remotebuildexecution.projects.instances.list` — `GET /v1alpha/{parent}/instances`: Lists instances in a project.
- `remotebuildexecution.projects.instances.create` — `POST /v1alpha/{parent}/instances`: Creates a new instance in the specified region.
- `remotebuildexecution.projects.instances.workerpools.list` — `GET /v1alpha/{parent}/workerpools`: Lists worker pools in an instance.
- `remotebuildexecution.projects.instances.workerpools.create` — `POST /v1alpha/{parent}/workerpools`: Creates a new worker pool with a specified size and configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi/`.
