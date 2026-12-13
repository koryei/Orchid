---
name: apisguru-apis-hubapi-com-webhooks-v3-openapi
description: Call the Webhooks Webhooks API (version v3, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hubapi.com-webhooks-v3-openapi. Use when a task mentions Webhooks Webhooks or operations such as get-/webhooks/v3/{appId}/settingsgetAll, put-/webhooks/v3/{appId}/settingsconfigure, delete-/webhooks/v3/{appId}/settingsclear.
---

# Webhooks Webhooks

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Webhooks Webhooks API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hubapi.com-webhooks-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hubapi.com-webhooks-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hubapi.com`.
4. Authentication: API key (`developerhapikey`).

## Operations (9)

- `get-/webhooks/v3/{appId}/settingsgetAll` — `GET /webhooks/v3/{appId}/settings`
- `put-/webhooks/v3/{appId}/settingsconfigure` — `PUT /webhooks/v3/{appId}/settings`
- `delete-/webhooks/v3/{appId}/settingsclear` — `DELETE /webhooks/v3/{appId}/settings`
- `get-/webhooks/v3/{appId}/subscriptionsgetAll` — `GET /webhooks/v3/{appId}/subscriptions`
- `post-/webhooks/v3/{appId}/subscriptionscreate` — `POST /webhooks/v3/{appId}/subscriptions`
- `post-/webhooks/v3/{appId}/subscriptions/batch/updateupdateBatch` — `POST /webhooks/v3/{appId}/subscriptions/batch/update`
- `get-/webhooks/v3/{appId}/subscriptions/{subscriptionId}getById` — `GET /webhooks/v3/{appId}/subscriptions/{subscriptionId}`
- `delete-/webhooks/v3/{appId}/subscriptions/{subscriptionId}archive` — `DELETE /webhooks/v3/{appId}/subscriptions/{subscriptionId}`
- `patch-/webhooks/v3/{appId}/subscriptions/{subscriptionId}update` — `PATCH /webhooks/v3/{appId}/subscriptions/{subscriptionId}`

## Verify

Run `bun test` inside `packages/apisguru-apis-hubapi.com-webhooks-v3-openapi/`.
