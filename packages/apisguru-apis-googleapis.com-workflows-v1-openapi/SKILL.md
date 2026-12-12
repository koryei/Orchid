---
name: apisguru-apis-googleapis-com-workflows-v1-openapi
description: Call the Workflows API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-workflows-v1-openapi. Use when a task mentions Workflows API or operations such as workflows.projects.locations.workflows.get, workflows.projects.locations.workflows.delete, workflows.projects.locations.workflows.patch.
---

# Workflows API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Workflows API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-workflows-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-workflows-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://workflows.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `workflows.projects.locations.workflows.get` — `GET /v1/{name}`: Gets details of a single workflow.
- `workflows.projects.locations.workflows.delete` — `DELETE /v1/{name}`: Deletes a workflow with the specified name.
- `workflows.projects.locations.workflows.patch` — `PATCH /v1/{name}`: Updates an existing workflow.
- `workflows.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `workflows.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `workflows.projects.locations.workflows.listRevisions` — `GET /v1/{name}:listRevisions`: Lists revisions for a given workflow.
- `workflows.projects.locations.workflows.list` — `GET /v1/{parent}/workflows`: Lists workflows in a given project and location.
- `workflows.projects.locations.workflows.create` — `POST /v1/{parent}/workflows`: Creates a new workflow.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-workflows-v1-openapi/`.
