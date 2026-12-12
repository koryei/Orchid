---
name: apisguru-apis-mastercard-com-open-banking-connect-pis-1-16-9d326
description: Call the Open Banking - Payments initiation service API (version 1.16.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mastercard.com-open-banking-connect-pis-1.16.0-swagger. Use when a task mentions Open Banking - Payments initiation service or operations such as POST /payments/aspsps, POST /payments/consents/raw, POST /payments/cross-border-credit-transfers.
---

# Open Banking - Payments initiation service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Open Banking - Payments initiation service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mastercard.com-open-banking-connect-pis-1.16.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mastercard.com-open-banking-connect-pis-1.16.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/openbanking/sandbox/connect/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `POST /payments/aspsps`: Get list of ASPSPs
- `POST /payments/consents/raw`: Extracts the original raw consent given by the aspsp
- `POST /payments/cross-border-credit-transfers`: Redeem the payment
- `POST /payments/cross-border-credit-transfers/consents`: Request consent initiation via redirect
- `POST /payments/cross-border-credit-transfers/payment-status`: Get payment status
- `POST /payments/domestic-credit-transfers`: Redeem the payment
- `POST /payments/domestic-credit-transfers/consents`: Request consent initiation via redirect
- `POST /payments/domestic-credit-transfers/payment-status`: Get payment status
- `GET /payments/health`: Returns the status of each connectivity provider
- `POST /payments/sepa-credit-transfers`: Redeem the payment
- `POST /payments/sepa-credit-transfers/consents`: Request consent initiation via redirect
- `POST /payments/sepa-credit-transfers/payment-status`: Get payment status

## Verify

Run `bun test` inside `packages/apisguru-apis-mastercard.com-open-banking-connect-pis-1.16.0-swagger/`.
