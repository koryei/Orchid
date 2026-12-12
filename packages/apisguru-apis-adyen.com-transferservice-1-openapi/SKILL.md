---
name: apisguru-apis-adyen-com-transferservice-1-openapi
description: Call the Transfers API API (version 1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-transferservice-1-openapi. Use when a task mentions Transfers API or operations such as get-transactions, get-transactions-id, post-transfers.
---

# Transfers API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Transfers API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-transferservice-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-transferservice-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://balanceplatform-api-test.adyen.com/btl/v1`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`), API key (`clientKey`).

## Operations (3)

- `get-transactions` — `GET /transactions`: Get all transactions
- `get-transactions-id` — `GET /transactions/{id}`: Get a transaction
- `post-transfers` — `POST /transfers`: Transfer funds

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-transferservice-1-openapi/`.
