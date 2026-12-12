---
name: apisguru-apis-nowpayments-io-1-0-0-openapi
description: Call the NOWPayments API API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nowpayments.io-1.0.0-openapi. Use when a task mentions NOWPayments API or operations such as getEstimatedPrice, getTheMinimumPaymentAmount, getListOfPayments.
---

# NOWPayments API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NOWPayments API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nowpayments.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nowpayments.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nowpayments.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `getEstimatedPrice` — `GET /v1/estimate`: Get estimated price
- `getTheMinimumPaymentAmount` — `GET /v1/min-amount`: Get the minimum payment amount
- `getListOfPayments` — `GET /v1/payment/`: Get list of payments
- `getUpdatePaymentEstimate` — `POST /v1/payment/{id}/update-merchant-estimate`: Get/Update payment estimate
- `getPaymentStatus` — `GET /v1/payment/{payment_id}`: Get payment status
- `verifyPayout` — `POST /v1/payout/{withdrawals-id}/verify`: Verify payout
- `getSubPartners` — `GET /v1/sub-partner`: Get sub-partners
- `getSubPartnerBalance` — `GET /v1/sub-partner/balance/{id}`: Get sub-partner balance
- `getTransfer` — `GET /v1/sub-partner/transfer/{id}`: Get transfer
- `getAllTransfers` — `GET /v1/sub-partner/transfers`: Get all transfers
- `getManyRecurringPayments` — `GET /v1/subscriptions`: Get many recurring payments
- `getManyPlans` — `GET /v1/subscriptions/plans`: Get many plans
- `getOnePlan` — `GET /v1/subscriptions/plans/{plan-id}`: Get one plan
- `updatePlan` — `PATCH /v1/subscriptions/plans/{plan-id}`: Update plan
- `getOneRecurringPayment` — `GET /v1/subscriptions/{sub_id}`: Get one recurring payment
- `deleteRecurringPayment` — `DELETE /v1/subscriptions/{sub_id}`: Delete recurring payment

## Verify

Run `bun test` inside `packages/apisguru-apis-nowpayments.io-1.0.0-openapi/`.
