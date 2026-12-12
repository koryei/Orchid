---
name: apisguru-apis-brandlovers-com-1-0-0-swagger
description: Call the BrandLovers Marketplace API V1 API (version 1.0.0, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-brandlovers.com-1.0.0-swagger. Use when a task mentions BrandLovers Marketplace API V1 or operations such as GET /order/{orderId}, POST /order/{orderId}/shipment/cancel, POST /order/{orderId}/shipment/delivered.
---

# BrandLovers Marketplace API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BrandLovers Marketplace API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-brandlovers.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-brandlovers.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.brandlovers.com/marketplace/v1`.
4. Authentication: API key (`authorization`).

## Operations (25 of 36 shown)

- `GET /order/{orderId}`: Returns all details of a order
- `POST /order/{orderId}/shipment/cancel`: Confirm shipment canceletion (when requested by the customer) or failure to deliver
- `POST /order/{orderId}/shipment/delivered`: Confirms that a shipment was delivered
- `POST /order/{orderId}/shipment/exchange`: Confirm item exchange
- `POST /order/{orderId}/shipment/return`: Confirm order item return and refund
- `POST /order/{orderId}/shipment/sent`: Update new order to include shipment information
- `GET /orders`: Returns orders details
- `GET /orders/shipments/delivered`: Returns list of shipments
- `POST /orders/shipments/delivered`: Bulk update of order shipments
- `GET /orders/shipments/shipped`: Returns a list of shipments shipped
- `POST /orders/shipments/shipped`: Bulk update of order shipments
- `GET /orders/status/approved`: Return list of approved orders
- `GET /orders/status/canceled`: Returns lists of canceled orders
- `GET /orders/status/delivered`: Returns a list of orders successfully delivered associated with this seller.
- `GET /orders/status/new`: Returns a list of orders flagged as new.
- `GET /orders/status/partiallyDelivered`: Returns a list of partially deliverd orders
- `GET /orders/status/partiallySent`: Returns a list of orders partially fullfiled
- `GET /orders/status/sent`: Returns a list with orders fully sent
- `POST /product`: Create a new product to the marketplace
- `GET /product/{skuSellerId}`: Returns details of a single product using the seller skuSellerId
- `PUT /product/{skuSellerId}`: Update product details
- `PUT /product/{skuSellerId}/prices`: Allows seller to update prices of a single SKU
- `PUT /product/{skuSellerId}/status`: Enable/disable a single product in the Marketplace
- `PUT /product/{skuSellerId}/stock`: Update a single product stock
- `GET /products`: Returns a list of products loaded into BrandLovers Marketplace

## Verify

Run `bun test` inside `packages/apisguru-apis-brandlovers.com-1.0.0-swagger/`.
