---
name: apisguru-apis-velopayments-com-2-35-57-openapi
description: Call the Velo Payments APIs API (version 2.35.57, 100 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-velopayments.com-2.35.57-openapi. Use when a task mentions Velo Payments APIs or operations such as veloAuth, listFundingAuditDeltas, listPaymentChanges.
---

# Velo Payments APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Velo Payments APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-velopayments.com-2.35.57-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-velopayments.com-2.35.57-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.sandbox.velopayments.com/`.
4. Authentication: OAuth 2.0 (`OAuth2`), HTTP Basic (`basicAuth`), OAuth 2.0 (`oAuthVeloBackOffice`).

## Operations (25 of 100 shown)

- `veloAuth` — `POST /v1/authenticate`: Authentication endpoint
- `listFundingAuditDeltas` — `GET /v1/deltas/fundings`: Get Funding Audit Delta
- `listPaymentChanges` — `GET /v1/deltas/payments`: V1 List Payment Changes
- `getFundingByIdV1` — `GET /v1/fundings/{fundingId}`: Get Funding
- `logout` — `POST /v1/logout`: Logout
- `resetPassword` — `POST /v1/password/reset`: Reset password
- `listPaymentChannelRulesV1` — `GET /v1/paymentChannelRules`: List Payment Channel Country Rules
- `getFundingsV1` — `GET /v1/paymentaudit/fundings`: V1 Get Fundings for Payor
- `getPayoutStatsV1` — `GET /v1/paymentaudit/payoutStatistics`: V1 Get Payout Statistics
- `withdrawPayment` — `POST /v1/payments/{paymentId}/withdraw`: Withdraw a Payment
- `payorLinksV1` — `GET /v1/payorLinks`: List Payor Links
- `createPayorLinks` — `POST /v1/payorLinks`: Create a Payor Link
- `getPayorByIdV1` — `GET /v1/payors/{payorId}`: Get Payor
- `payorCreateApplicationV1` — `POST /v1/payors/{payorId}/applications`: Create Application
- `payorCreateApiKeyV1` — `POST /v1/payors/{payorId}/applications/{applicationId}/keys`: Create API Key
- `payorGetBranding` — `GET /v1/payors/{payorId}/branding`: Get Branding
- `payorAddPayorLogoV1` — `POST /v1/payors/{payorId}/branding/logos`: Add Logo
- `payorEmailOptOut` — `POST /v1/payors/{payorId}/reminderEmailsUpdate`: Reminder Email Opt-Out
- `setNotificationsRequest` — `POST /v1/sourceAccounts/{sourceAccountId}/notifications`: Set notifications
- `listSupportedCountriesV1` — `GET /v1/supportedCountries`: List Supported Countries
- `validateAccessToken` — `POST /v1/validate`: validate
- `listWebhooksV1` — `GET /v1/webhooks`: List the details about the webhooks for the given payor.
- `createWebhookV1` — `POST /v1/webhooks`: Create Webhook
- `getWebhookV1` — `GET /v1/webhooks/{webhookId}`: Get details about the given webhook.
- `updateWebhookV1` — `POST /v1/webhooks/{webhookId}`: Update Webhook

## Verify

Run `bun test` inside `packages/apisguru-apis-velopayments.com-2.35.57-openapi/`.
