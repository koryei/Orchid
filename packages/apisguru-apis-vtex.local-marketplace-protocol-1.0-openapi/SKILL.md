---
name: apisguru-apis-vtex-local-marketplace-protocol-1-0-openapi
description: Call the Marketplace Protocol API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi. Use when a task mentions Marketplace Protocol or operations such as fulfillment-simulation-external-marketplace, send-category-mapping-vtex-mapper, vtex-mapper-registration.
---

# Marketplace Protocol

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Marketplace Protocol API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (15)

- `fulfillment-simulation-external-marketplace` — `POST /api/checkout/pub/orderForms/simulation`: Fulfillment simulation - External Marketplace
- `send-category-mapping-vtex-mapper` — `POST /portal.vtexcommercestable.com.br/api/mkp-category-mapper/categories/marketplace/{id}`: Send Category Mapping to VTEX Mapper
- `vtex-mapper-registration` — `POST /portal.vtexcommercestable.com.br/api/mkp-category-mapper/connector/register`: VTEX Mapper Registration
- `EnqueueNewOrder` — `POST /{accountName}.vtexcommercestable.com.br/api/order-integration/orders`: New Order Integration
- `UpdateOrderStatus` — `PUT /{accountName}.vtexcommercestable.com.br/api/order-integration/orders/status`: Update Order Status
- `PlaceFulfillmentOrder` — `POST /{accountName}.{environment}.com.br/api/fulfillment/pvt/orders`: Place fulfillment order
- `AuthorizeDispatchForFulfillmentOrder` — `POST /{accountName}.{environment}.com.br/api/fulfillment/pvt/orders/{orderId}/fulfill`: Authorize dispatch for fulfillment order
- `fulfillment-simulation` — `POST /{fulfillmentEndpoint}/pvt/orderForms/simulation`: Fulfillment simulation - External Seller
- `order-placement` — `POST /{fulfillmentEndpoint}/pvt/orders`: Order placement
- `mkp-order-cancellation` — `POST /{fulfillmentEndpoint}/pvt/orders/{orderId}/cancel`: Marketplace order cancellation
- `authorize-fulfillment` — `POST /{fulfillmentEndpoint}/pvt/orders/{sellerOrderId}/fulfill`: Authorize fulfillment
- `cancel-order-in-marketplace` — `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/cancel`: Cancel order in marketplace
- `send-invoice` — `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice`: Send invoice
- `send-tracking-information` — `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}`: Send tracking information
- `update-tracking-status` — `POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}/tracking`: Update tracking status

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi/`.
