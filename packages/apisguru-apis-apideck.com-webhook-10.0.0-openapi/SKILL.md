---
name: apisguru-apis-apideck-com-webhook-10-0-0-openapi
description: Call the Webhook API API (version 10.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-webhook-10.0.0-openapi. Use when a task mentions Webhook API or operations such as eventLogsAll, webhookVerify, webhooksResolve.
---

# Webhook API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Webhook API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-webhook-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-webhook-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (10)

- `eventLogsAll` — `GET /webhook/logs`: List event logs
- `webhookVerify` — `GET /webhook/w/{id}/{serviceId}`: Resolve and Execute a connection webhook
- `webhooksResolve` — `POST /webhook/w/{id}/{serviceId}`: Resolve and Execute a connection webhook
- `webhooksAll` — `GET /webhook/webhooks`: List webhook subscriptions
- `webhooksAdd` — `POST /webhook/webhooks`: Create webhook subscription
- `webhooksOne` — `GET /webhook/webhooks/{id}`: Get webhook subscription
- `webhooksDelete` — `DELETE /webhook/webhooks/{id}`: Delete webhook subscription
- `webhooksUpdate` — `PATCH /webhook/webhooks/{id}`: Update webhook subscription
- `webhooksExecute` — `POST /webhook/webhooks/{id}/execute/{serviceId}`: Execute a webhook
- `webhooksShortExecute` — `POST /webhook/webhooks/{id}/x/{serviceId}`: Execute a webhook

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-webhook-10.0.0-openapi/`.
