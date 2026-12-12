---
name: apisguru-apis-nbg-gr-v3-1-5-openapi
description: Call the Account and Transaction API Specification - UK API (version v3.1.5, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nbg.gr-v3.1.5-openapi. Use when a task mentions Account and Transaction API Specification - UK or operations such as POST /account-access-consents, GET /account-access-consents/{consentId}, DELETE /account-access-consents/{consentId}.
---

# Account and Transaction API Specification - UK

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account and Transaction API Specification - UK API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nbg.gr-v3.1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nbg.gr-v3.1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apis.nbg.gr/sandbox/uk.openbanking.accountinfo/oauth2/v3.1.5`.
4. Authentication: OAuth 2.0 (`Authorization-Code-Token`), OAuth 2.0 (`Client-Credentials-Token`), API key (`Client-Id`).

## Operations (21)

- `POST /account-access-consents`: Create Account Access Consents
- `GET /account-access-consents/{consentId}`: Get Account Access Consents
- `DELETE /account-access-consents/{consentId}`: Delete Account Access Consents
- `GET /accounts`: Get Accounts
- `GET /accounts/{accountId}`: Get Accounts
- `GET /accounts/{accountId}/balances`: Get Balances
- `GET /accounts/{accountId}/beneficiaries`: Get Beneficiaries
- `GET /accounts/{accountId}/parties`: Get Parties
- `GET /accounts/{accountId}/party`: Get Party
- `GET /accounts/{accountId}/scheduled-payments`: Get Scheduled Payments
- `GET /accounts/{accountId}/standing-orders`: Get Standing Orders
- `GET /accounts/{accountId}/statements`: Get Statements
- `GET /accounts/{accountId}/statements/{statementId}`: Get Statements
- `GET /accounts/{accountId}/statements/{statementId}/file`: Get Statements
- `GET /accounts/{accountId}/statements/{statementId}/transactions`: Get Transactions
- `GET /accounts/{accountId}/transactions`: Get Transactions
- `GET /party`: Get Party
- `PUT /sandbox`: Import Sandbox
- `POST /sandbox`: Create Sandbox
- `GET /sandbox/{sandboxId}`: Export Sandbox
- `DELETE /sandbox/{sandboxId}`: Delete Sandbox

## Verify

Run `bun test` inside `packages/apisguru-apis-nbg.gr-v3.1.5-openapi/`.
