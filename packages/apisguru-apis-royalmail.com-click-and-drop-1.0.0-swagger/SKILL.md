---
name: apisguru-apis-royalmail-com-click-and-drop-1-0-0-swagger
description: Call the ChannelShipper & Royal Mail Public API API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-royalmail.com-click-and-drop-1.0.0-swagger. Use when a task mentions ChannelShipper & Royal Mail Public API or operations such as GetOrdersAsync, CreateOrdersAsync, GetOrdersWithDetailsAsync.
---

# ChannelShipper & Royal Mail Public API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ChannelShipper & Royal Mail Public API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-royalmail.com-click-and-drop-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-royalmail.com-click-and-drop-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: API key (`Bearer`).

## Operations (9)

- `GetOrdersAsync` — `GET /orders`: Retrieve pageable list of orders
- `CreateOrdersAsync` — `POST /orders`: Create orders
- `GetOrdersWithDetailsAsync` — `GET /orders/full`: Retrieve pageable list of orders with details
- `UpdateOrdersStatusAsync` — `PUT /orders/status`: Set order status
- `GetSpecificOrdersAsync` — `GET /orders/{orderIdentifiers}`: Retrieve specific orders
- `DeleteOrdersAsync` — `DELETE /orders/{orderIdentifiers}`: Delete orders
- `GetSpecificOrdersWithDetailsAsync` — `GET /orders/{orderIdentifiers}/full`: Retrieve details of the specific orders
- `GetOrdersLabelAsync` — `GET /orders/{orderIdentifiers}/label`: Return a single PDF file with generated label and/or associated document(s)
- `GetVersionAsync` — `GET /version`: Get API version details.

## Verify

Run `bun test` inside `packages/apisguru-apis-royalmail.com-click-and-drop-1.0.0-swagger/`.
