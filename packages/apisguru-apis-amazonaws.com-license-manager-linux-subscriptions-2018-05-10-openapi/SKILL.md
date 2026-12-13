---
name: apisguru-apis-amazonaws-com-license-manager-linux-subscrip-c7bf6
description: Call the AWS License Manager Linux Subscriptions API (version 2018-05-10, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-license-manager-linux-subscriptions-2018-05-10-openapi. Use when a task mentions AWS License Manager Linux Subscriptions or operations such as GetServiceSettings, ListLinuxSubscriptionInstances, ListLinuxSubscriptions.
---

# AWS License Manager Linux Subscriptions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS License Manager Linux Subscriptions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-license-manager-linux-subscriptions-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-license-manager-linux-subscriptions-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://license-manager-linux-subscriptions.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `GetServiceSettings` — `POST /subscription/GetServiceSettings`: Lists the Linux subscriptions service settings.
- `ListLinuxSubscriptionInstances` — `POST /subscription/ListLinuxSubscriptionInstances`: Lists the running Amazon EC2 instances that were discovered with commercial Linux subscriptions.
- `ListLinuxSubscriptions` — `POST /subscription/ListLinuxSubscriptions`: Lists the Linux subscriptions that have been discovered.
- `UpdateServiceSettings` — `POST /subscription/UpdateServiceSettings`: Updates the service settings for Linux subscriptions.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-license-manager-linux-subscriptions-2018-05-10-openapi/`.
