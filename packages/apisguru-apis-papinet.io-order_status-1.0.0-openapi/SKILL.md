---
name: apisguru-apis-papinet-io-order-status-1-0-0-openapi
description: Call the papiNet API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-papinet.io-orderstatus-1.0.0-openapi. Use when a task mentions papiNet API or operations such as GET /orders, GET /orders/{orderId}.
---

# papiNet API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the papiNet API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-papinet.io-order_status-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-papinet.io-order_status-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://papinet.papinet.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /orders`: List orders
- `GET /orders/{orderId}`: Get an order

## Verify

Run `bun test` inside `packages/apisguru-apis-papinet.io-order_status-1.0.0-openapi/`.
