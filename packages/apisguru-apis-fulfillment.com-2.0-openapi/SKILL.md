---
name: apisguru-apis-fulfillment-com-2-0-openapi
description: Call the Fulfillment.com APIv2 API (version 2.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fulfillment.com-2.0-openapi. Use when a task mentions Fulfillment.com APIv2 or operations such as get-accounting, get-inventory, post-oauth-accesstoken.
---

# Fulfillment.com APIv2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fulfillment.com APIv2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fulfillment.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fulfillment.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fulfillment.com/v2`.
4. Authentication: API key (`apiKey`), OAuth 2.0 (`fdcAuth`).

## Operations (13)

- `get-accounting` — `GET /accounting`: List Order Accounting
- `get-inventory` — `GET /inventory`: List of Item Inventories
- `post-oauth-accesstoken` — `POST /oauth/access_token`: Generate an Access Token
- `get-orders` — `GET /orders`: List of Orders
- `post-orders` — `POST /orders`: New Order
- `getOrder` — `GET /orders/{id}`: Order Details
- `delete-orders-id` — `DELETE /orders/{id}`: Cancel an Order
- `put-orders-id-ship` — `PUT /orders/{id}/ship`: Ship an Order
- `put-orders-id-status` — `PUT /orders/{id}/status`: Update Order Status
- `get-returns` — `GET /returns`: List Returns
- `put-returns` — `PUT /returns`: Inform us of an RMA
- `get-track` — `GET /track`: Tracking
- `get-users-me` — `GET /users/me`: About Me

## Verify

Run `bun test` inside `packages/apisguru-apis-fulfillment.com-2.0-openapi/`.
