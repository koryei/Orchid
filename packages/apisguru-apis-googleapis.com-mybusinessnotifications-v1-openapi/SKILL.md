---
name: apisguru-apis-googleapis-com-mybusinessnotifications-v1-openapi
description: Call the My Business Notifications API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessnotifications-v1-openapi. Use when a task mentions My Business Notifications API or operations such as mybusinessnotifications.accounts.getNotificationSetting, mybusinessnotifications.accounts.updateNotificationSetting.
---

# My Business Notifications API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Notifications API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessnotifications-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessnotifications-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessnotifications.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `mybusinessnotifications.accounts.getNotificationSetting` — `GET /v1/{name}`: Returns the pubsub notification settings for the account.
- `mybusinessnotifications.accounts.updateNotificationSetting` — `PATCH /v1/{name}`: Sets the pubsub notification setting for the account informing Google which topic to send pubsub…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessnotifications-v1-openapi/`.
