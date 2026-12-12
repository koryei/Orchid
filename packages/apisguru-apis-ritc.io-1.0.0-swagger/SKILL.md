---
name: apisguru-apis-ritc-io-1-0-0-swagger
description: Call the Ritc API (version 1.0.0, 66 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ritc.io-1.0.0-swagger. Use when a task mentions Ritc or operations such as listActions, addAction, getAction.
---

# Ritc

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ritc API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ritc.io-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ritc.io-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ritc.io`.
4. Authentication: API key (`Authorization`).

## Operations (25 of 66 shown)

- `listActions` — `GET /actions`: List actions
- `addAction` — `POST /actions`: Create a new action
- `getAction` — `GET /actions/{action_id}`: Get an action
- `removeAction` — `DELETE /actions/{action_id}`: Delete an action
- `updateAction` — `PATCH /actions/{action_id}`: Update information about a specific action
- `admin` — `GET /admin`: Ping the server
- `logInRitc` — `POST /admin/log`: Log a message
- `pingRitc` — `GET /admin/ping`: Ping the server
- `listApps` — `GET /apps`: Get apps information
- `addApp` — `POST /apps`: Create a new app
- `listAppChannels` — `GET /apps/channels/users`: Get app channels
- `listAppChannelUsers` — `GET /apps/channels/{channel_id}/users`: Get users of a specified channel
- `getAppChannelUser` — `GET /apps/channels/{channel_id}/users/{user_id}`: Get user of a specified channel
- `addAppChannelUser` — `POST /apps/channels/{channel_id}/users/{user_id}`: Create user channel
- `listChannelExternalCredentials` — `GET /apps/ext/api/credentials`: Get external credentials
- `addChannelExternalCredentials` — `POST /apps/ext/api/credentials`: Create new external credentials
- `getChannelExternalCredentials` — `GET /apps/ext/api/credentials/{channel_id}`: Get credentials for a channel in an app
- `removeChannelExternalCredentials` — `DELETE /apps/ext/api/credentials/{channel_id}`: Delete credentials for a channel
- `updateChannelExternalCredentials` — `PATCH /apps/ext/api/credentials/{channel_id}`: Update credentials for a channel
- `runRuleGroup` — `POST /apps/rulegroup/run/{rule_id_list}`: Run specified rule group in the app
- `runApp` — `POST /apps/rules/run`: Run active app rules
- `getApp` — `GET /apps/{app_id}`: Get app information
- `removeApp` — `DELETE /apps/{app_id}`: Delete an app
- `updateApp` — `PATCH /apps/{app_id}`: Update an app
- `listChannels` — `GET /channels`: Retrieve Channels

## Verify

Run `bun test` inside `packages/apisguru-apis-ritc.io-1.0.0-swagger/`.
