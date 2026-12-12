---
name: apisguru-apis-nexmo-com-account-1-0-4-openapi
description: Call the Account API API (version 1.0.4, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-account-1.0.4-openapi. Use when a task mentions Account API or operations such as getAccountBalance, registerSender, changeAccountSettings.
---

# Account API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Account API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-account-1.0.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-account-1.0.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (8)

- `getAccountBalance` — `GET /account/get-balance`: Get Account Balance
- `registerSender` — `POST /account/register-sender`: Register an email sender
- `changeAccountSettings` — `POST /account/settings`: Change Account Settings
- `topUpAccountBalance` — `POST /account/top-up`: Top Up Account Balance
- `retrieveAPISecrets` — `GET /accounts/{api_key}/secrets`: Retrieve API Secrets
- `createAPISecret` — `POST /accounts/{api_key}/secrets`: Create API Secret
- `retrieveAPISecret` — `GET /accounts/{api_key}/secrets/{secret_id}`: Retrieve one API Secret
- `revokeAPISecret` — `DELETE /accounts/{api_key}/secrets/{secret_id}`: Revoke an API Secret

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-account-1.0.4-openapi/`.
