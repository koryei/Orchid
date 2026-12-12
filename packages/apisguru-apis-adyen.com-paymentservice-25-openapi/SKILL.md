---
name: apisguru-apis-adyen-com-paymentservice-25-openapi
description: Call the Adyen Payment API API (version 25, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-paymentservice-25-openapi. Use when a task mentions Adyen Payment API or operations such as post-authorise, post-authorise3d, post-cancel.
---

# Adyen Payment API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Payment API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-paymentservice-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-paymentservice-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/Payment/v25`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (7)

- `post-authorise` — `POST /authorise`: Create an authorisation
- `post-authorise3d` — `POST /authorise3d`: Complete a 3DS authorisation
- `post-cancel` — `POST /cancel`: Cancel an authorisation
- `post-cancelOrRefund` — `POST /cancelOrRefund`: Cancel or refund a payment
- `post-capture` — `POST /capture`: Capture an authorisation
- `post-refund` — `POST /refund`: Refund a captured payment
- `post-voidPendingRefund` — `POST /voidPendingRefund`: Cancel an in-person refund

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-paymentservice-25-openapi/`.
