---
name: apisguru-apis-vtex-local-orders-api-1-0-openapi
description: Call the Orders API API (version 1.0, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-orders-api-1.0-openapi. Use when a task mentions Orders API or operations such as GetWindowToChangeSeller, UpdateWindowToChangeSeller, StatusCompleted.
---

# Orders API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Orders API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-orders-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-orders-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 28 shown)

- `GetWindowToChangeSeller` — `GET /api/checkout/pvt/configuration/window-to-change-seller`: Get window to change seller
- `UpdateWindowToChangeSeller` — `POST /api/checkout/pvt/configuration/window-to-change-seller`: Update window to change seller
- `StatusCompleted` — `GET /api/oms/pvt/admin/reports/completed`: Export order report with status 'Completed'
- `StatusInProgress` — `GET /api/oms/pvt/admin/reports/inprogress`: Export order report with status 'In Progress'
- `Getfeedorderstatus` — `GET /api/oms/pvt/feed/orders/status`: Get feed order status
- `ListOrders` — `GET /api/oms/pvt/orders`: List orders
- `GetOrder` — `GET /api/oms/pvt/orders/{orderId}`: Get order
- `CancelOrder` — `POST /api/oms/pvt/orders/{orderId}/cancel`: Cancel order
- `RegisterChange` — `POST /api/oms/pvt/orders/{orderId}/changes`: Register change on order
- `GetConversation` — `GET /api/oms/pvt/orders/{orderId}/conversation-message`: Retrieve order conversation
- `AddLog` — `POST /api/oms/pvt/orders/{orderId}/interactions`: Add log in orders
- `InvoiceNotification` — `POST /api/oms/pvt/orders/{orderId}/invoice`: Order invoice notification
- `Updatepartialinvoice.SendTrackingNumber` — `PATCH /api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}`: Update order's partial invoice (send tracking number)
- `UpdateTrackingStatus` — `PUT /api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}/tracking`: Update order tracking status
- `GetPaymenttransaction` — `GET /api/oms/pvt/orders/{orderId}/payment-transaction`: Retrieve payment transaction
- `SendPaymentNotification` — `POST /api/oms/pvt/orders/{orderId}/payments/{paymentId}/payment-notification`: Send payment notification
- `StartHandling` — `POST /api/oms/pvt/orders/{orderId}/start-handling`: Start handling order
- `Userorderslist` — `GET /api/oms/user/orders`: Retrieve user's orders
- `Userorderdetails` — `GET /api/oms/user/orders/{orderId}`: Retrieve user order details
- `TestJSONataExpression` — `POST /api/orders/expressions/jsonata`: Test JSONata expression
- `Getfeedorderstatus1` — `GET /api/orders/feed`: Retrieve feed items
- `Commititemfeedorderstatus` — `POST /api/orders/feed`: Commit feed items
- `GetFeedConfiguration` — `GET /api/orders/feed/config`: Get feed configuration
- `FeedConfiguration` — `POST /api/orders/feed/config`: Create or update feed configuration
- `FeedConfigurationDelete` — `DELETE /api/orders/feed/config`: Delete feed configuration

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-orders-api-1.0-openapi/`.
