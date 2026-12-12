---
name: apisguru-apis-adyen-com-recurringservice-49-openapi
description: Call the Adyen Recurring API API (version 49, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-recurringservice-49-openapi. Use when a task mentions Adyen Recurring API or operations such as post-createPermit, post-disable, post-listRecurringDetails.
---

# Adyen Recurring API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Recurring API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-recurringservice-49-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-recurringservice-49-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/Recurring/v49`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (5)

- `post-createPermit` — `POST /createPermit`: Create new permits linked to a recurring contract.
- `post-disable` — `POST /disable`: Disable stored payment details
- `post-listRecurringDetails` — `POST /listRecurringDetails`: Get stored payment details
- `post-notifyShopper` — `POST /notifyShopper`: Ask issuer to notify the shopper
- `post-scheduleAccountUpdater` — `POST /scheduleAccountUpdater`: Schedule running the Account Updater

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-recurringservice-49-openapi/`.
