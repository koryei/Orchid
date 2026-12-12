---
name: apisguru-apis-stripe-com-2022-11-15-openapi
description: Call the Stripe API API (version 2022-11-15, 452 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-stripe.com-2022-11-15-openapi. Use when a task mentions Stripe API or operations such as GetAccount, PostAccountLinks, GetAccounts.
---

# Stripe API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Stripe API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-stripe.com-2022-11-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-stripe.com-2022-11-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.stripe.com/`.
4. Authentication: HTTP Basic (`basicAuth`), HTTP Bearer (`bearerAuth`).

## Operations (25 of 452 shown)

- `GetAccount` — `GET /v1/account`: Retrieves the details of an account.
- `PostAccountLinks` — `POST /v1/account_links`: Creates an AccountLink object that includes a single-use Stripe URL that the platform can redirect…
- `GetAccounts` — `GET /v1/accounts`: Returns a list of accounts connected to your platform via Connect .
- `PostAccounts` — `POST /v1/accounts`: With Connect , you can create Stripe accounts for your users.
- `GetAccountsAccount` — `GET /v1/accounts/{account}`: Retrieves the details of an account.
- `PostAccountsAccount` — `POST /v1/accounts/{account}`: Updates a connected account by setting the values of the parameters passed.
- `DeleteAccountsAccount` — `DELETE /v1/accounts/{account}`: With Connect , you can delete accounts you manage.
- `PostAccountsAccountBankAccounts` — `POST /v1/accounts/{account}/bank_accounts`: Create an external account for a given account.
- `GetAccountsAccountBankAccountsId` — `GET /v1/accounts/{account}/bank_accounts/{id}`: Retrieve a specified external account for a given account.
- `PostAccountsAccountBankAccountsId` — `POST /v1/accounts/{account}/bank_accounts/{id}`: Updates the metadata, account holder name, account holder type of a bank account belonging to a…
- `DeleteAccountsAccountBankAccountsId` — `DELETE /v1/accounts/{account}/bank_accounts/{id}`: Delete a specified external account for a given account.
- `GetAccountsAccountCapabilities` — `GET /v1/accounts/{account}/capabilities`: Returns a list of capabilities associated with the account.
- `GetAccountsAccountCapabilitiesCapability` — `GET /v1/accounts/{account}/capabilities/{capability}`: Retrieves information about the specified Account Capability.
- `PostAccountsAccountCapabilitiesCapability` — `POST /v1/accounts/{account}/capabilities/{capability}`: Updates an existing Account Capability.
- `GetAccountsAccountExternalAccounts` — `GET /v1/accounts/{account}/external_accounts`: List external accounts for an account.
- `PostAccountsAccountExternalAccounts` — `POST /v1/accounts/{account}/external_accounts`: Create an external account for a given account.
- `GetAccountsAccountExternalAccountsId` — `GET /v1/accounts/{account}/external_accounts/{id}`: Retrieve a specified external account for a given account.
- `PostAccountsAccountExternalAccountsId` — `POST /v1/accounts/{account}/external_accounts/{id}`: Updates the metadata, account holder name, account holder type of a bank account belonging to a…
- `DeleteAccountsAccountExternalAccountsId` — `DELETE /v1/accounts/{account}/external_accounts/{id}`: Delete a specified external account for a given account.
- `PostAccountsAccountLoginLinks` — `POST /v1/accounts/{account}/login_links`: Creates a single-use login link for an Express account to access their Stripe dashboard.
- `GetAccountsAccountPeople` — `GET /v1/accounts/{account}/people`: Returns a list of people associated with the account’s legal entity.
- `PostAccountsAccountPeople` — `POST /v1/accounts/{account}/people`: Creates a new person.
- `GetAccountsAccountPeoplePerson` — `GET /v1/accounts/{account}/people/{person}`: Retrieves an existing person.
- `PostAccountsAccountPeoplePerson` — `POST /v1/accounts/{account}/people/{person}`: Updates an existing person.
- `DeleteAccountsAccountPeoplePerson` — `DELETE /v1/accounts/{account}/people/{person}`: Deletes an existing person’s relationship to the account’s legal entity.

## Verify

Run `bun test` inside `packages/apisguru-apis-stripe.com-2022-11-15-openapi/`.
