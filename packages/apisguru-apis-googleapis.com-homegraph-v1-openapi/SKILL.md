---
name: apisguru-apis-googleapis-com-homegraph-v1-openapi
description: Call the HomeGraph API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-homegraph-v1-openapi. Use when a task mentions HomeGraph API or operations such as homegraph.devices.query, homegraph.devices.reportStateAndNotification, homegraph.devices.requestSync.
---

# HomeGraph API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HomeGraph API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-homegraph-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-homegraph-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://homegraph.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `homegraph.devices.query` — `POST /v1/devices:query`: Gets the current states in Home Graph for the given set of the third-party user's devices.
- `homegraph.devices.reportStateAndNotification` — `POST /v1/devices:reportStateAndNotification`: Reports device state and optionally sends device notifications.
- `homegraph.devices.requestSync` — `POST /v1/devices:requestSync`: Requests Google to send an action.devices.SYNC…
- `homegraph.devices.sync` — `POST /v1/devices:sync`: Gets all the devices associated with the given third-party user.
- `homegraph.agentUsers.delete` — `DELETE /v1/{agentUserId}`: Unlinks the given third-party user from your smart home Action.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-homegraph-v1-openapi/`.
