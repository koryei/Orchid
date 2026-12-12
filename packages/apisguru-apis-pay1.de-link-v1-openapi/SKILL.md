---
name: apisguru-apis-pay1-de-link-v1-openapi
description: Call the PAYONE Link API API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pay1.de-link-v1-openapi. Use when a task mentions PAYONE Link API or operations such as getPaymentLinks, createPaymentLink, getPaymentLink.
---

# PAYONE Link API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PAYONE Link API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pay1.de-link-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pay1.de-link-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://onelink.pay1.de/api`.
4. Authentication: HTTP Payone-Hmac-Sha256 (`createAuth`), HTTP Payone-Hmac-Sha256 (`getMultipleAuth`), HTTP Payone-Hmac-Sha256 (`getSingleAuth`).

## Operations (4)

- `getPaymentLinks` — `GET /v1/payment-links`: List all payment links.
- `createPaymentLink` — `POST /v1/payment-links`: Create a payment link.
- `getPaymentLink` — `GET /v1/payment-links/{linkId}`: Get payment link by id.
- `updatePaymentLink` — `PUT /v1/payment-links/{linkId}`: Update a payment link.

## Verify

Run `bun test` inside `packages/apisguru-apis-pay1.de-link-v1-openapi/`.
