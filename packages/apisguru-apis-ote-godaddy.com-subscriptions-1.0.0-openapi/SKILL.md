---
name: apisguru-apis-ote-godaddy-com-subscriptions-1-0-0-openapi
description: Call the API API (version 1.0.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ote-godaddy.com-subscriptions-1.0.0-openapi. Use when a task mentions API or operations such as list, productGroups, get.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ote-godaddy.com-subscriptions-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ote-godaddy.com-subscriptions-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.ote-godaddy.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `list` — `GET /v1/subscriptions`: Retrieve a list of Subscriptions for the specified Shopper
- `productGroups` — `GET /v1/subscriptions/productGroups`: Retrieve a list of ProductGroups for the specified Shopper
- `get` — `GET /v1/subscriptions/{subscriptionId}`: Retrieve details for the specified Subscription
- `cancel` — `DELETE /v1/subscriptions/{subscriptionId}`: Cancel the specified Subscription
- `update` — `PATCH /v1/subscriptions/{subscriptionId}`: Update details for the specified Subscription

## Verify

Run `bun test` inside `packages/apisguru-apis-ote-godaddy.com-subscriptions-1.0.0-openapi/`.
