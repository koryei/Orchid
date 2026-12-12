---
name: apisguru-apis-googleapis-com-workspaceevents-v1-openapi
description: Call the Google Workspace Events API API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-workspaceevents-v1-openapi. Use when a task mentions Google Workspace Events API or operations such as workspaceevents.subscriptions.list, workspaceevents.subscriptions.create, workspaceevents.subscriptions.get.
---

# Google Workspace Events API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Workspace Events API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-workspaceevents-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-workspaceevents-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://workspaceevents.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `workspaceevents.subscriptions.list` — `GET /v1/subscriptions`: Developer Preview(https://developers.google.com/workspace/preview): Lists Google Workspace…
- `workspaceevents.subscriptions.create` — `POST /v1/subscriptions`: Developer Preview(https://developers.google.com/workspace/preview): Creates a Google Workspace…
- `workspaceevents.subscriptions.get` — `GET /v1/{name}`: Developer Preview(https://developers.google.com/workspace/preview): Gets details about a Google…
- `workspaceevents.subscriptions.delete` — `DELETE /v1/{name}`: Developer Preview(https://developers.google.com/workspace/preview): Deletes a Google Workspace…
- `workspaceevents.subscriptions.patch` — `PATCH /v1/{name}`: Developer Preview(https://developers.google.com/workspace/preview): Updates or renews a Google…
- `workspaceevents.subscriptions.reactivate` — `POST /v1/{name}:reactivate`: Developer Preview(https://developers.google.com/workspace/preview): Reactivates a suspended Google…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-workspaceevents-v1-openapi/`.
