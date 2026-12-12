---
name: apisguru-apis-adyen-com-notificationconfigurationservice-6-78a42
description: Call the Notification Configuration API API (version 6, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-notificationconfigurationservice-6-openapi. Use when a task mentions Notification Configuration API or operations such as post-createNotificationConfiguration, post-deleteNotificationConfigurations, post-getNotificationConfiguration.
---

# Notification Configuration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Notification Configuration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-notificationconfigurationservice-6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-notificationconfigurationservice-6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cal-test.adyen.com/cal/services/Notification/v6`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (6)

- `post-createNotificationConfiguration` — `POST /createNotificationConfiguration`: Subscribe to notifications
- `post-deleteNotificationConfigurations` — `POST /deleteNotificationConfigurations`: Delete a notification subscription configuration
- `post-getNotificationConfiguration` — `POST /getNotificationConfiguration`: Get a notification subscription configuration
- `post-getNotificationConfigurationList` — `POST /getNotificationConfigurationList`: Get a list of notification subscription configurations
- `post-testNotificationConfiguration` — `POST /testNotificationConfiguration`: Test a notification configuration
- `post-updateNotificationConfiguration` — `POST /updateNotificationConfiguration`: Update a notification subscription configuration

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-notificationconfigurationservice-6-openapi/`.
