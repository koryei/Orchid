---
name: apisguru-apis-adyen-com-paymentservice-30-openapi
description: Call the Adyen Payment API API (version 30, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-paymentservice-30-openapi. Use when a task mentions Adyen Payment API or operations such as post-adjustAuthorisation, post-authorise, post-authorise3d.
---

# Adyen Payment API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Payment API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-paymentservice-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-paymentservice-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://pal-test.adyen.com/pal/servlet/Payment/v30`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (9)

- `post-adjustAuthorisation` — `POST /adjustAuthorisation`: Change the authorised amount
- `post-authorise` — `POST /authorise`: Create an authorisation
- `post-authorise3d` — `POST /authorise3d`: Complete a 3DS authorisation
- `post-cancel` — `POST /cancel`: Cancel an authorisation
- `post-cancelOrRefund` — `POST /cancelOrRefund`: Cancel or refund a payment
- `post-capture` — `POST /capture`: Capture an authorisation
- `post-refund` — `POST /refund`: Refund a captured payment
- `post-technicalCancel` — `POST /technicalCancel`: Cancel an authorisation using your reference
- `post-voidPendingRefund` — `POST /voidPendingRefund`: Cancel an in-person refund

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-paymentservice-30-openapi/`.
