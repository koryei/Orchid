---
name: apisguru-apis-rebilly-com-2-1-openapi
description: Call the Rebilly REST API API (version 2.1, 184 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rebilly.com-2.1-openapi. Use when a task mentions Rebilly REST API or operations such as Get3DSecureCollection, Post3DSecure, Get3DSecure.
---

# Rebilly REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rebilly REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rebilly.com-2.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rebilly.com-2.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api-sandbox.rebilly.com`.
4. Authentication: HTTP Bearer (`JWT`), API key (`PublishableApiKey`), API key (`SecretApiKey`).

## Operations (25 of 184 shown)

- `Get3DSecureCollection` — `GET /3dsecure`: Retrieve a list of ThreeDSecure entries
- `Post3DSecure` — `POST /3dsecure`: Create a ThreeDSecure entry
- `Get3DSecure` — `GET /3dsecure/{id}`: Retrieve a ThreeDSecure entry
- `GetAmlEntry` — `GET /aml`: Search PEP/Sanctions/Adverse Media lists
- `GetAttachmentCollection` — `GET /attachments`: Retrieve a list of Attachments
- `PostAttachment` — `POST /attachments`: Create an Attachment
- `GetAttachment` — `GET /attachments/{id}`: Retrieve an Attachment
- `PutAttachment` — `PUT /attachments/{id}`: Update the Attachment with predefined ID
- `DeleteAttachment` — `DELETE /attachments/{id}`: Delete an Attachment
- `GetAuthenticationOption` — `GET /authentication-options`: Read current authentication options
- `PutAuthenticationOption` — `PUT /authentication-options`: Change authentication options
- `GetAuthenticationTokenCollection` — `GET /authentication-tokens`: Retrieve a list of auth tokens
- `PostAuthenticationToken` — `POST /authentication-tokens`: Login
- `GetAuthenticationTokenVerification` — `GET /authentication-tokens/{token}`: Verify
- `DeleteAuthenticationToken` — `DELETE /authentication-tokens/{token}`: Logout a customer
- `PostAuthenticationTokenExchange` — `POST /authentication-tokens/{token}/exchange`: Exchange
- `GetBankAccountCollection` — `GET /bank-accounts`: Retrieve a list of bank accounts
- `PostBankAccount` — `POST /bank-accounts`: Create a Bank Account
- `GetBankAccount` — `GET /bank-accounts/{id}`: Retrieve a Bank Account
- `PutBankAccount` — `PUT /bank-accounts/{id}`: Create a Bank Account with predefined ID
- `PatchBankAccount` — `PATCH /bank-accounts/{id}`: Update a bank account's values
- `PostBankAccountDeactivation` — `POST /bank-accounts/{id}/deactivation`: Deactivate a Bank Account
- `GetBlocklistCollection` — `GET /blocklists`: Retrieve a list of blocklists
- `PostBlocklist` — `POST /blocklists`: Create a blocklist
- `GetBlocklist` — `GET /blocklists/{id}`: Retrieve a blocklist

## Verify

Run `bun test` inside `packages/apisguru-apis-rebilly.com-2.1-openapi/`.
