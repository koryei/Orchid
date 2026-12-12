---
name: apisguru-apis-openbankingproject-ch-1-3-8-2020-12-14-swiss-7d4a7
description: Call the Swiss NextGen Banking API-Framework API (version 1.3.82020-12-14 - Swiss…, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbankingproject.ch-1.3.82020-12-14---swiss-edition-1.3.8.1-ch-openapi. Use when a task mentions Swiss NextGen Banking API-Framework or operations such as getAccountList, readAccountDetails, getBalances.
---

# Swiss NextGen Banking API-Framework

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Swiss NextGen Banking API-Framework API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbankingproject.ch-1.3.8_2020-12-14---swiss-edition-1.3.8.1-ch-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openbankingproject.ch-1.3.8_2020-12-14---swiss-edition-1.3.8.1-ch-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.dev.openbankingproject.ch`.
4. Authentication: HTTP Bearer (`BearerAuthOAuth`).

## Operations (25 of 34 shown)

- `getAccountList` — `GET /v1/accounts`: Read account list
- `readAccountDetails` — `GET /v1/accounts/{account-id}`: Read account details
- `getBalances` — `GET /v1/accounts/{account-id}/balances`: Read balance
- `getTransactionList` — `GET /v1/accounts/{account-id}/transactions`: Read transaction list of an account
- `getTransactionDetails` — `GET /v1/accounts/{account-id}/transactions/{transactionId}`: Read transaction details
- `createConsent` — `POST /v1/consents`: Create consent
- `getConsentInformation` — `GET /v1/consents/{consentId}`: Get consent request
- `deleteConsent` — `DELETE /v1/consents/{consentId}`: Delete Consent
- `getConsentAuthorisation` — `GET /v1/consents/{consentId}/authorisations`: Get consent authorisation sub-resources request
- `startConsentAuthorisation` — `POST /v1/consents/{consentId}/authorisations`: Start the authorisation process for a consent
- `getConsentScaStatus` — `GET /v1/consents/{consentId}/authorisations/{authorisationId}`: Read the SCA status of the consent authorisation
- `updateConsentsPsuData` — `PUT /v1/consents/{consentId}/authorisations/{authorisationId}`: Update PSU Data for consents
- `getConsentStatus` — `GET /v1/consents/{consentId}/status`: Consent status request
- `checkAvailabilityOfFunds` — `POST /v1/funds-confirmations`: Confirmation of funds request
- `createSigningBasket` — `POST /v1/signing-baskets`: Create a signing basket resource
- `getSigningBasket` — `GET /v1/signing-baskets/{basketId}`: Returns the content of an signing basket object
- `deleteSigningBasket` — `DELETE /v1/signing-baskets/{basketId}`: Delete the signing basket
- `getSigningBasketAuthorisation` — `GET /v1/signing-baskets/{basketId}/authorisations`: Get signing basket authorisation sub-resources request
- `startSigningBasketAuthorisation` — `POST /v1/signing-baskets/{basketId}/authorisations`: Start the authorisation process for a signing basket
- `getSigningBasketScaStatus` — `GET /v1/signing-baskets/{basketId}/authorisations/{authorisationId}`: Read the SCA status of the signing basket authorisation
- `updateSigningBasketPsuData` — `PUT /v1/signing-baskets/{basketId}/authorisations/{authorisationId}`: Update PSU data for signing basket
- `getSigningBasketStatus` — `GET /v1/signing-baskets/{basketId}/status`: Read the status of the signing basket
- `initiatePayment` — `POST /v1/{payment-service}/{payment-product}`: Payment initiation request
- `getPaymentInformation` — `GET /v1/{payment-service}/{payment-product}/{paymentId}`: Get payment information
- `cancelPayment` — `DELETE /v1/{payment-service}/{payment-product}/{paymentId}`: Payment cancellation request

## Verify

Run `bun test` inside `packages/apisguru-apis-openbankingproject.ch-1.3.8_2020-12-14---swiss-edition-1.3.8.1-ch-openapi/`.
