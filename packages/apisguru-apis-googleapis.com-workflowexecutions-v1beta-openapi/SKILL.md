---
name: apisguru-apis-googleapis-com-workflowexecutions-v1beta-openapi
description: Call the Workflow Executions API API (version v1beta, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-workflowexecutions-v1beta-openapi. Use when a task mentions Workflow Executions API or operations such as workflowexecutions.projects.locations.workflows.executions.get, workflowexecutions.projects.locations.workflows.executions.cancel, workflowexecutions.projects.locations.workflows.executions.list.
---

# Workflow Executions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Workflow Executions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-workflowexecutions-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-workflowexecutions-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://workflowexecutions.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `workflowexecutions.projects.locations.workflows.executions.get` — `GET /v1beta/{name}`: Returns an execution of the given name.
- `workflowexecutions.projects.locations.workflows.executions.cancel` — `POST /v1beta/{name}:cancel`: Cancels an execution of the given name.
- `workflowexecutions.projects.locations.workflows.executions.list` — `GET /v1beta/{parent}/executions`: Returns a list of executions which belong to the workflow with the given name.
- `workflowexecutions.projects.locations.workflows.executions.create` — `POST /v1beta/{parent}/executions`: Creates a new execution using the latest revision of the given workflow.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-workflowexecutions-v1beta-openapi/`.
