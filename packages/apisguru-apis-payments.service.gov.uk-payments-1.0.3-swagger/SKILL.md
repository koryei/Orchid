---
name: apisguru-apis-payments-service-gov-uk-payments-1-0-3-swagger
description: Call the GOV.UK Pay API API (version 1.0.3, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-payments.service.gov.uk-payments-1.0.3-swagger. Use when a task mentions GOV.UK Pay API or operations such as Search payments, Create a payment, Get a payment.
---

# GOV.UK Pay API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GOV.UK Pay API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-payments.service.gov.uk-payments-1.0.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-payments.service.gov.uk-payments-1.0.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://publicapi.payments.service.gov.uk`.
4. Authentication: API key (`Authorization`).

## Operations (10)

- `Search payments` — `GET /v1/payments`: Search payments
- `Create a payment` — `POST /v1/payments`: Create new payment
- `Get a payment` — `GET /v1/payments/{paymentId}`: Find payment by ID
- `Cancel a payment` — `POST /v1/payments/{paymentId}/cancel`: Cancel payment
- `Capture a payment` — `POST /v1/payments/{paymentId}/capture`: Capture payment
- `Get events for a payment` — `GET /v1/payments/{paymentId}/events`: Return payment events by ID
- `Get all refunds for a payment` — `GET /v1/payments/{paymentId}/refunds`: Get all refunds for a payment
- `Submit a refund for a payment` — `POST /v1/payments/{paymentId}/refunds`: Submit a refund for a payment
- `Get a payment refund` — `GET /v1/payments/{paymentId}/refunds/{refundId}`: Find payment refund by ID
- `Search refunds` — `GET /v1/refunds`: Search refunds

## Verify

Run `bun test` inside `packages/apisguru-apis-payments.service.gov.uk-payments-1.0.3-swagger/`.
