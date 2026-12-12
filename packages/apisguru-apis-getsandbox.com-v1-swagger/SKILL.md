---
name: apisguru-apis-getsandbox-com-v1-swagger
description: Call the Sandbox API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-getsandbox.com-v1-swagger. Use when a task mentions Sandbox API or operations such as getSandboxesActivity, getSandboxes, createSandbox.
---

# Sandbox API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sandbox API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-getsandbox.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-getsandbox.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://getsandbox.com/api`.
4. Authentication: API key (`apikey`).

## Operations (9)

- `getSandboxesActivity` — `GET /1/activity/search`: searchActivity
- `getSandboxes` — `GET /1/sandboxes`: getSandboxes
- `createSandbox` — `POST /1/sandboxes`: createSandbox
- `getSandbox` — `GET /1/sandboxes/{sandboxName}`: getSandbox
- `updateSandbox` — `PUT /1/sandboxes/{sandboxName}`: updateSandbox
- `deleteSandbox` — `DELETE /1/sandboxes/{sandboxName}`: deleteSandbox
- `forkSandbox` — `GET /1/sandboxes/{sandboxName}/fork`: forkSandbox
- `getSandboxState` — `GET /1/sandboxes/{sandboxName}/state`: getSandboxState
- `deleteSandboxState` — `DELETE /1/sandboxes/{sandboxName}/state`: deleteSandboxState

## Verify

Run `bun test` inside `packages/apisguru-apis-getsandbox.com-v1-swagger/`.
