---
name: apisguru-apis-googleapis-com-clouderrorreporting-v1beta1-openapi
description: Call the Error Reporting API API (version v1beta1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-clouderrorreporting-v1beta1-openapi. Use when a task mentions Error Reporting API or operations such as clouderrorreporting.projects.groups.get, clouderrorreporting.projects.groups.update, clouderrorreporting.projects.events.list.
---

# Error Reporting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Error Reporting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-clouderrorreporting-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-clouderrorreporting-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://clouderrorreporting.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `clouderrorreporting.projects.groups.get` — `GET /v1beta1/{groupName}`: Get the specified group.
- `clouderrorreporting.projects.groups.update` — `PUT /v1beta1/{name}`: Replace the data for the specified group.
- `clouderrorreporting.projects.events.list` — `GET /v1beta1/{projectName}/events`: Lists the specified events.
- `clouderrorreporting.projects.deleteEvents` — `DELETE /v1beta1/{projectName}/events`: Deletes all error events of a given project.
- `clouderrorreporting.projects.events.report` — `POST /v1beta1/{projectName}/events:report`: Report an individual error event and record the event to a log.
- `clouderrorreporting.projects.groupStats.list` — `GET /v1beta1/{projectName}/groupStats`: Lists the specified groups.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-clouderrorreporting-v1beta1-openapi/`.
