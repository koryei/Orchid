---
name: apisguru-apis-up-com-au-v1-openapi
description: Call the Up API API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-up.com.au-v1-openapi. Use when a task mentions Up API or operations such as GET /accounts, GET /accounts/{accountId}/transactions, GET /accounts/{id}.
---

# Up API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Up API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-up.com.au-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-up.com.au-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.up.com.au/api/v1`.
4. Authentication: HTTP Bearer (`bearerauth`).

## Operations (18)

- `GET /accounts`: List accounts
- `GET /accounts/{accountId}/transactions`: List transactions by account
- `GET /accounts/{id}`: Retrieve account
- `GET /categories`: List categories
- `GET /categories/{id}`: Retrieve category
- `GET /tags`: List tags
- `GET /transactions`: List transactions
- `GET /transactions/{id}`: Retrieve transaction
- `PATCH /transactions/{transactionId}/relationships/category`: Categorize transaction
- `POST /transactions/{transactionId}/relationships/tags`: Add tags to transaction
- `DELETE /transactions/{transactionId}/relationships/tags`: Remove tags from transaction
- `GET /util/ping`: Ping
- `GET /webhooks`: List webhooks
- `POST /webhooks`: Create webhook
- `GET /webhooks/{id}`: Retrieve webhook
- `DELETE /webhooks/{id}`: Delete webhook
- `GET /webhooks/{webhookId}/logs`: List webhook logs
- `POST /webhooks/{webhookId}/ping`: Ping webhook

## Verify

Run `bun test` inside `packages/apisguru-apis-up.com.au-v1-openapi/`.
