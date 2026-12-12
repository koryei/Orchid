---
name: apisguru-apis-nexmo-com-subaccounts-1-0-8-openapi
description: Call the Subaccounts API API (version 1.0.8, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-subaccounts-1.0.8-openapi. Use when a task mentions Subaccounts API or operations such as retrieveBalanceTransfers, transferBalance, retrieveCreditTransfers.
---

# Subaccounts API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Subaccounts API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-subaccounts-1.0.8-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-subaccounts-1.0.8-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/accounts`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (9)

- `retrieveBalanceTransfers` — `GET /{api_key}/balance-transfers`: Retrieve list of balance transfers
- `transferBalance` — `POST /{api_key}/balance-transfers`: Transfer balance
- `retrieveCreditTransfers` — `GET /{api_key}/credit-transfers`: Retrieve list of credit transfers
- `transferCredit` — `POST /{api_key}/credit-transfers`: Transfer credit
- `retrieveSubaccountsList` — `GET /{api_key}/subaccounts`: Retrieve list of subaccounts
- `createSubAccount` — `POST /{api_key}/subaccounts`: Create subaccount
- `retrieveSubaccount` — `GET /{api_key}/subaccounts/{subaccount_key}`: Retrieve a subaccount
- `modifySubaccount` — `PATCH /{api_key}/subaccounts/{subaccount_key}`: Modify a subaccount
- `transferNumber` — `POST /{api_key}/transfer-number`: Transfer number

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-subaccounts-1.0.8-openapi/`.
