---
name: apisguru-apis-adyen-com-checkoutservice-v71-71-openapi
description: Call the Adyen Checkout API API (version 71, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-checkoutservice-v71-71-openapi. Use when a task mentions Adyen Checkout API or operations such as post-applePay-sessions, post-cancels, post-cardDetails.
---

# Adyen Checkout API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Adyen Checkout API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-checkoutservice-v71-71-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-checkoutservice-v71-71-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://checkout-test.adyen.com/v71`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (25)

- `post-applePay-sessions` — `POST /applePay/sessions`: Get an Apple Pay session
- `post-cancels` — `POST /cancels`: Cancel an authorised payment
- `post-cardDetails` — `POST /cardDetails`: Get the list of brands on the card
- `post-donations` — `POST /donations`: Start a transaction for donations
- `post-orders` — `POST /orders`: Create an order
- `post-orders-cancel` — `POST /orders/cancel`: Cancel an order
- `post-originKeys` — `POST /originKeys`: Create originKey values for domains
- `post-paymentLinks` — `POST /paymentLinks`: Create a payment link
- `get-paymentLinks-linkId` — `GET /paymentLinks/{linkId}`: Get a payment link
- `patch-paymentLinks-linkId` — `PATCH /paymentLinks/{linkId}`: Update the status of a payment link
- `post-paymentMethods` — `POST /paymentMethods`: Get a list of available payment methods
- `post-paymentMethods-balance` — `POST /paymentMethods/balance`: Get the balance of a gift card
- `post-paymentSession` — `POST /paymentSession`: Create a payment session
- `post-payments` — `POST /payments`: Start a transaction
- `post-payments-details` — `POST /payments/details`: Submit details for a payment
- `post-payments-result` — `POST /payments/result`: Verify a payment result
- `post-payments-paymentPspReference-amountUpdates` — `POST /payments/{paymentPspReference}/amountUpdates`: Update an authorised amount
- `post-payments-paymentPspReference-cancels` — `POST /payments/{paymentPspReference}/cancels`: Cancel an authorised payment
- `post-payments-paymentPspReference-captures` — `POST /payments/{paymentPspReference}/captures`: Capture an authorised payment
- `post-payments-paymentPspReference-refunds` — `POST /payments/{paymentPspReference}/refunds`: Refund a captured payment
- `post-payments-paymentPspReference-reversals` — `POST /payments/{paymentPspReference}/reversals`: Refund or cancel a payment
- `post-sessions` — `POST /sessions`: Create a payment session
- `get-sessions-sessionId` — `GET /sessions/{sessionId}`: Get the result of a payment session
- `get-storedPaymentMethods` — `GET /storedPaymentMethods`: Get tokens for stored payment details
- `delete-storedPaymentMethods-storedPaymentMethodId` — `DELETE /storedPaymentMethods/{storedPaymentMethodId}`: Delete a token for stored payment details

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-checkoutservice-v71-71-openapi/`.
