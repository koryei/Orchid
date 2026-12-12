---
name: apisguru-apis-vtex-local-payments-gateway-api-1-0-openapi
description: Call the Payments Gateway API API (version 1.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-payments-gateway-api-1.0-openapi. Use when a task mentions Payments Gateway API or operations such as 2.SendPaymentsPublic, Affiliations, InsertAffiliation.
---

# Payments Gateway API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Payments Gateway API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-payments-gateway-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-payments-gateway-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (22)

- `2.SendPaymentsPublic` — `POST /api/pub/transactions/{transactionId}/payments`: 2.1 Send Payments Information Public
- `Affiliations` — `GET /api/pvt/affiliations`: Affiliations
- `InsertAffiliation` — `POST /api/pvt/affiliations`: Insert Affiliation
- `AffiliationById` — `GET /api/pvt/affiliations/{affiliationId}`: Affiliation By Id
- `UpdateAffiliation` — `PUT /api/pvt/affiliations/{affiliationId}`: Update Affiliation
- `Installmentsoptions` — `GET /api/pvt/installments`: Installments options
- `AvailablePaymentMethods` — `GET /api/pvt/merchants/payment-systems`: Available Payment Methods
- `Rules` — `GET /api/pvt/rules`: Rules
- `InsertRule` — `POST /api/pvt/rules`: Insert Rule
- `RuleById` — `GET /api/pvt/rules/{ruleId}`: Rule By Id
- `PutRuleById` — `PUT /api/pvt/rules/{ruleId}`: Rule By Id
- `Rule` — `DELETE /api/pvt/rules/{ruleId}`: Delete Rule
- `1.Createanewtransaction` — `POST /api/pvt/transactions`: 1. Starts a new transaction
- `TransactionDetails` — `GET /api/pvt/transactions/{transactionId}`: Transaction Details
- `3.SendAdditionalData` — `POST /api/pvt/transactions/{transactionId}/additional-data`: 3. Send Additional Data
- `4.Doauthorization` — `POST /api/pvt/transactions/{transactionId}/authorization-request`: Do authorization
- `Cancelthetransaction` — `POST /api/pvt/transactions/{transactionId}/cancellation-request`: Cancel the transaction
- `2.SendPaymentsWithSavedCreditCard` — `POST /api/pvt/transactions/{transactionId}/payments`: 2.2 Send Payments With Saved Credit Card
- `PaymentDetails` — `GET /api/pvt/transactions/{transactionId}/payments/{paymentId}`: Payment Details
- `Refundthetransaction` — `POST /api/pvt/transactions/{transactionId}/refunding-request`: Refund the transaction
- `Settlethetransaction` — `POST /api/pvt/transactions/{transactionId}/settlement-request`: Settle the transaction
- `TransactionSettlementDetails` — `GET /api/pvt/transactions/{transactionId}/settlements`: Transaction Settlement Details

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-payments-gateway-api-1.0-openapi/`.
