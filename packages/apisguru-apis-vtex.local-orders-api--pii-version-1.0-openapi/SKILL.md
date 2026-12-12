---
name: apisguru-apis-vtex-local-orders-api-pii-version-1-0-openapi
description: Call the Orders API (PII version) API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-orders-api--pii-version-1.0-openapi. Use when a task mentions Orders API (PII version) or operations such as ListOrders2, GetOrder2, StartHandling2.
---

# Orders API (PII version)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Orders API (PII version) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-orders-api--pii-version-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-orders-api--pii-version-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`VtexIdclientAutCookie`), API key (`appKey`), API key (`appToken`).

## Operations (6)

- `ListOrders2` — `POST /api/orders/extendsearch/orders`: List orders
- `GetOrder2` — `GET /api/orders/pvt/document/{orderId}`: Get order
- `StartHandling2` — `POST /api/orders/pvt/document/{orderId}/actions/start-handling`: Start handling order
- `CancelOrder2` — `POST /api/orders/pvt/document/{orderId}/cancel`: Cancel order
- `InvoiceNotification2` — `POST /api/orders/pvt/document/{orderId}/invoices`: Order invoice notification
- `SendPaymentNotification2` — `POST /api/orders/pvt/document/{orderId}/payment/{paymentId}/notify-payment`: Send payment notification

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-orders-api--pii-version-1.0-openapi/`.
