---
name: apisguru-apis-increase-com-0-0-1-openapi
description: Call the Increase API API (version 0.0.1, 131 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-increase.com-0.0.1-openapi. Use when a task mentions Increase API or operations such as listaccountnumbers, createanaccountnumber, retrieveanaccountnumber.
---

# Increase API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Increase API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-increase.com-0.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-increase.com-0.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.increase.com`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (25 of 131 shown)

- `listaccountnumbers` — `GET /account_numbers`: List Account Numbers
- `createanaccountnumber` — `POST /account_numbers`: Create an Account Number
- `retrieveanaccountnumber` — `GET /account_numbers/{account_number_id}`: Retrieve an Account Number
- `updateanaccountnumber` — `PATCH /account_numbers/{account_number_id}`: Update an Account Number
- `listaccountstatements` — `GET /account_statements`: List Account Statements
- `retrieveanaccountstatement` — `GET /account_statements/{account_statement_id}`: Retrieve an Account Statement
- `listaccounttransfers` — `GET /account_transfers`: List Account Transfers
- `createanaccounttransfer` — `POST /account_transfers`: Create an Account Transfer
- `retrieveanaccounttransfer` — `GET /account_transfers/{account_transfer_id}`: Retrieve an Account Transfer
- `approveanaccounttransfer` — `POST /account_transfers/{account_transfer_id}/approve`: Approve an Account Transfer
- `cancelanaccounttransfer` — `POST /account_transfers/{account_transfer_id}/cancel`: Cancel an Account Transfer
- `listaccounts` — `GET /accounts`: List Accounts
- `createanaccount` — `POST /accounts`: Create an Account
- `retrieveanaccount` — `GET /accounts/{account_id}`: Retrieve an Account
- `updateanaccount` — `PATCH /accounts/{account_id}`: Update an Account
- `closeanaccount` — `POST /accounts/{account_id}/close`: Close an Account
- `listachprenotifications` — `GET /ach_prenotifications`: List ACH Prenotifications
- `createanachprenotification` — `POST /ach_prenotifications`: Create an ACH Prenotification
- `retrieveanachprenotification` — `GET /ach_prenotifications/{ach_prenotification_id}`: Retrieve an ACH Prenotification
- `listachtransfers` — `GET /ach_transfers`: List ACH Transfers
- `createanachtransfer` — `POST /ach_transfers`: Create an ACH Transfer
- `retrieveanachtransfer` — `GET /ach_transfers/{ach_transfer_id}`: Retrieve an ACH Transfer
- `approveanachtransfer` — `POST /ach_transfers/{ach_transfer_id}/approve`: Approve an ACH Transfer
- `cancelapendingachtransfer` — `POST /ach_transfers/{ach_transfer_id}/cancel`: Cancel a pending ACH Transfer
- `lookupthebalanceforanaccount` — `POST /balance_lookups`: Look up the balance for an Account

## Verify

Run `bun test` inside `packages/apisguru-apis-increase.com-0.0.1-openapi/`.
