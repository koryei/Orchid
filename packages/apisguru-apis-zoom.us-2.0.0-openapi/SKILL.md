---
name: apisguru-apis-zoom-us-2-0-0-openapi
description: Call the Zoom API API (version 2.0.0, 373 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zoom.us-2.0.0-openapi. Use when a task mentions Zoom API or operations such as accounts, accountCreate, account.
---

# Zoom API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Zoom API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zoom.us-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zoom.us-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.zoom.us/v2`.
4. Authentication: API key (`Bearer`), OAuth 2.0 (`ClientCredentials`), OAuth 2.0 (`OAuth`).

## Operations (25 of 373 shown)

- `accounts` — `GET /accounts`: List sub accounts
- `accountCreate` — `POST /accounts`: Create a sub account
- `account` — `GET /accounts/{accountId}`: Get sub account details
- `accountDisassociate` — `DELETE /accounts/{accountId}`: Disassociate a sub account
- `accountBilling` — `GET /accounts/{accountId}/billing`: Get billing information
- `accountBillingUpdate` — `PATCH /accounts/{accountId}/billing`: Update billing information
- `accountBillingInvoices` — `GET /accounts/{accountId}/billing/invoices`: List billing invoices
- `getAccountBillingInvoice` — `GET /accounts/{accountId}/billing/invoices/{invoiceId}`: Get invoice details
- `getAccountLockSettings` — `GET /accounts/{accountId}/lock_settings`: Get locked settings
- `updateAccountLockSettings` — `PATCH /accounts/{accountId}/lock_settings`: Update locked settings
- `accountManagedDomain` — `GET /accounts/{accountId}/managed_domains`: Get managed domains
- `accountOptionsUpdate` — `PATCH /accounts/{accountId}/options`: Update options
- `updateAccountOwner` — `PUT /accounts/{accountId}/owner`: Update the account owner
- `updatePhoneSettings` — `PATCH /accounts/{accountId}/phone/settings`: Update BYOC settings
- `setUpAccount` — `POST /accounts/{accountId}/phone/setup`: Set up a Zoom Phone account
- `postPhoneSIPTrunk` — `POST /accounts/{accountId}/phone/sip_trunk/trunks`: Assign SIP trunks
- `updatePhoneSIPTrunk` — `PATCH /accounts/{accountId}/phone/sip_trunk/trunks/{sipTrunkId}`: Update SIP trunk details
- `accountPlans` — `GET /accounts/{accountId}/plans`: Get plan Information
- `accountPlanCreate` — `POST /accounts/{accountId}/plans`: Subscribe plans
- `accountPlanAddonUpdate` — `PUT /accounts/{accountId}/plans/addons`: Update an additional plan
- `accountPlanAddonCreate` — `POST /accounts/{accountId}/plans/addons`: Subscribe additional plan
- `accountPlanAddonCancel` — `PATCH /accounts/{accountId}/plans/addons/status`: Cancel additional plans
- `accountPlanBaseUpdate` — `PUT /accounts/{accountId}/plans/base`: Update a base plan
- `accountPlanBaseDelete` — `PATCH /accounts/{accountId}/plans/base/status`: Cancel a base plan
- `getPlanUsage` — `GET /accounts/{accountId}/plans/usage`: Get plan usage

## Verify

Run `bun test` inside `packages/apisguru-apis-zoom.us-2.0.0-openapi/`.
