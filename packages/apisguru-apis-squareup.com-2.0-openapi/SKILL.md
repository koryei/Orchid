---
name: apisguru-apis-squareup-com-2-0-openapi
description: Call the Square Connect API API (version 2.0, 200 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-squareup.com-2.0-openapi. Use when a task mentions Square Connect API or operations such as CreateMobileAuthorizationCode, RenewToken, RevokeToken.
---

# Square Connect API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Square Connect API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-squareup.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-squareup.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://connect.squareup.com`.
4. Authentication: OAuth 2.0 (`oauth2`), API key (`oauth2ClientSecret`).

## Operations (25 of 200 shown)

- `CreateMobileAuthorizationCode` — `POST /mobile/authorization-code`: CreateMobileAuthorizationCode
- `RenewToken` — `POST /oauth2/clients/{client_id}/access-token/renew`: RenewToken
- `RevokeToken` — `POST /oauth2/revoke`: RevokeToken
- `ObtainToken` — `POST /oauth2/token`: ObtainToken
- `ListEmployees` — `GET /v1/me/employees`: ListEmployees
- `CreateEmployee` — `POST /v1/me/employees`: CreateEmployee
- `RetrieveEmployee` — `GET /v1/me/employees/{employee_id}`: RetrieveEmployee
- `UpdateEmployee` — `PUT /v1/me/employees/{employee_id}`: UpdateEmployee
- `ListEmployeeRoles` — `GET /v1/me/roles`: ListEmployeeRoles
- `CreateEmployeeRole` — `POST /v1/me/roles`: CreateEmployeeRole
- `RetrieveEmployeeRole` — `GET /v1/me/roles/{role_id}`: RetrieveEmployeeRole
- `UpdateEmployeeRole` — `PUT /v1/me/roles/{role_id}`: UpdateEmployeeRole
- `ListOrders` — `GET /v1/{location_id}/orders`: ListOrders
- `RetrieveOrder` — `GET /v1/{location_id}/orders/{order_id}`: RetrieveOrder
- `UpdateOrder` — `PUT /v1/{location_id}/orders/{order_id}`: UpdateOrder
- `ListPayments` — `GET /v1/{location_id}/payments`: ListPayments
- `RetrievePayment` — `GET /v1/{location_id}/payments/{payment_id}`: RetrievePayment
- `ListRefunds` — `GET /v1/{location_id}/refunds`: ListRefunds
- `CreateRefund` — `POST /v1/{location_id}/refunds`: CreateRefund
- `ListSettlements` — `GET /v1/{location_id}/settlements`: ListSettlements
- `RetrieveSettlement` — `GET /v1/{location_id}/settlements/{settlement_id}`: RetrieveSettlement
- `RegisterDomain` — `POST /v2/apple-pay/domains`: RegisterDomain
- `ListBankAccounts` — `GET /v2/bank-accounts`: ListBankAccounts
- `GetBankAccountByV1Id` — `GET /v2/bank-accounts/by-v1-id/{v1_bank_account_id}`: GetBankAccountByV1Id
- `GetBankAccount` — `GET /v2/bank-accounts/{bank_account_id}`: GetBankAccount

## Verify

Run `bun test` inside `packages/apisguru-apis-squareup.com-2.0-openapi/`.
