---
name: apisguru-apis-openbanking-org-uk-confirmation-funds-openap-87a76
description: Call the Confirmation of Funds API Specification API (version 3.1.7, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi. Use when a task mentions Confirmation of Funds API Specification or operations such as CreateFundsConfirmationConsents, GetFundsConfirmationConsentsConsentId, DeleteFundsConfirmationConsentsConsentId.
---

# Confirmation of Funds API Specification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Confirmation of Funds API Specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://openbanking.org.uk`.
4. Authentication: OAuth 2.0 (`PSUOAuth2Security`), OAuth 2.0 (`TPPOAuth2Security`).

## Operations (4)

- `CreateFundsConfirmationConsents` — `POST /funds-confirmation-consents`: Create Funds Confirmation Consent
- `GetFundsConfirmationConsentsConsentId` — `GET /funds-confirmation-consents/{ConsentId}`: Get Funds Confirmation Consent
- `DeleteFundsConfirmationConsentsConsentId` — `DELETE /funds-confirmation-consents/{ConsentId}`: Delete Funds Confirmation Consent
- `CreateFundsConfirmations` — `POST /funds-confirmations`: Create Funds Confirmation

## Verify

Run `bun test` inside `packages/apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi/`.
