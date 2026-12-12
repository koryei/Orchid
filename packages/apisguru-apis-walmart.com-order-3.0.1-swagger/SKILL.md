---
name: apisguru-apis-walmart-com-order-3-0-1-swagger
description: Call the Orders API API (version 3.0.1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-walmart.com-order-3.0.1-swagger. Use when a task mentions Orders API or operations such as getAllOrders, getReleasedOrders, getNextCursorReleasedOrders.
---

# Orders API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Orders API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-walmart.com-order-3.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-walmart.com-order-3.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://developer.walmart.com/orderProxy/order-api-doc-app/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `getAllOrders` — `GET /v3/orders`: Get all orders
- `getReleasedOrders` — `GET /v3/orders/released`: Get all released orders
- `getNextCursorReleasedOrders` — `GET /v3/orders/released{nextCursor}`: Get released orders for next page
- `getOrderByPurchaseOrderId` — `GET /v3/orders/{purchaseOrderId}`: Get an order
- `acknowledgeOrders` — `POST /v3/orders/{purchaseOrderId}/acknowledge`: Acknowledge orders
- `cancelOrder` — `POST /v3/orders/{purchaseOrderId}/cancel`: Cancel order lines
- `refundOrder` — `POST /v3/orders/{purchaseOrderId}/refund`: Refund order lines
- `shippingOrder` — `POST /v3/orders/{purchaseOrderId}/shipping`: Shipping updates
- `getAllOrdersNext` — `GET /v3/orders{nextCursor}`: Get orders for next page

## Verify

Run `bun test` inside `packages/apisguru-apis-walmart.com-order-3.0.1-swagger/`.
