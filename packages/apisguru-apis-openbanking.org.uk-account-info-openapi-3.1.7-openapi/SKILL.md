---
name: apisguru-apis-openbanking-org-uk-account-info-openapi-3-1-53317
description: Call the Account and Transaction API Specification API (version 3.1.7, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openbanking.org.uk-account-info-openapi-3.1.7-openapi. Use when a task mentions Account and Transaction API Specification or operations such as CreateAccountAccessConsents, GetAccountAccessConsentsConsentId, DeleteAccountAccessConsentsConsentId.
---

# Account and Transaction API Specification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account and Transaction API Specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openbanking.org.uk-account-info-openapi-3.1.7-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openbanking.org.uk-account-info-openapi-3.1.7-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://openbanking.org.uk`.
4. Authentication: OAuth 2.0 (`PSUOAuth2Security`), OAuth 2.0 (`TPPOAuth2Security`).

## Operations (25 of 29 shown)

- `CreateAccountAccessConsents` — `POST /account-access-consents`: Create Account Access Consents
- `GetAccountAccessConsentsConsentId` — `GET /account-access-consents/{ConsentId}`: Get Account Access Consents
- `DeleteAccountAccessConsentsConsentId` — `DELETE /account-access-consents/{ConsentId}`: Delete Account Access Consents
- `GetAccounts` — `GET /accounts`: Get Accounts
- `GetAccountsAccountId` — `GET /accounts/{AccountId}`: Get Accounts
- `GetAccountsAccountIdBalances` — `GET /accounts/{AccountId}/balances`: Get Balances
- `GetAccountsAccountIdBeneficiaries` — `GET /accounts/{AccountId}/beneficiaries`: Get Beneficiaries
- `GetAccountsAccountIdDirectDebits` — `GET /accounts/{AccountId}/direct-debits`: Get Direct Debits
- `GetAccountsAccountIdOffers` — `GET /accounts/{AccountId}/offers`: Get Offers
- `GetAccountsAccountIdParties` — `GET /accounts/{AccountId}/parties`: Get Parties
- `GetAccountsAccountIdParty` — `GET /accounts/{AccountId}/party`: Get Parties
- `GetAccountsAccountIdProduct` — `GET /accounts/{AccountId}/product`: Get Products
- `GetAccountsAccountIdScheduledPayments` — `GET /accounts/{AccountId}/scheduled-payments`: Get Scheduled Payments
- `GetAccountsAccountIdStandingOrders` — `GET /accounts/{AccountId}/standing-orders`: Get Standing Orders
- `GetAccountsAccountIdStatements` — `GET /accounts/{AccountId}/statements`: Get Statements
- `GetAccountsAccountIdStatementsStatementId` — `GET /accounts/{AccountId}/statements/{StatementId}`: Get Statements
- `GetAccountsAccountIdStatementsStatementIdFile` — `GET /accounts/{AccountId}/statements/{StatementId}/file`: Get Statements
- `GetAccountsAccountIdStatementsStatementIdTransactions` — `GET /accounts/{AccountId}/statements/{StatementId}/transactions`: Get Transactions
- `GetAccountsAccountIdTransactions` — `GET /accounts/{AccountId}/transactions`: Get Transactions
- `GetBalances` — `GET /balances`: Get Balances
- `GetBeneficiaries` — `GET /beneficiaries`: Get Beneficiaries
- `GetDirectDebits` — `GET /direct-debits`: Get Direct Debits
- `GetOffers` — `GET /offers`: Get Offers
- `GetParty` — `GET /party`: Get Parties
- `GetProducts` — `GET /products`: Get Products

## Verify

Run `bun test` inside `packages/apisguru-apis-openbanking.org.uk-account-info-openapi-3.1.7-openapi/`.
