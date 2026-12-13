---
name: apisguru-apis-googleapis-com-billingbudgets-v1beta1-openapi
description: Call the Cloud Billing Budget API API (version v1beta1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-billingbudgets-v1beta1-openapi. Use when a task mentions Cloud Billing Budget API or operations such as billingbudgets.billingAccounts.budgets.get, billingbudgets.billingAccounts.budgets.delete, billingbudgets.billingAccounts.budgets.patch.
---

# Cloud Billing Budget API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Billing Budget API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-billingbudgets-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-billingbudgets-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://billingbudgets.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `billingbudgets.billingAccounts.budgets.get` — `GET /v1beta1/{name}`: Returns a budget.
- `billingbudgets.billingAccounts.budgets.delete` — `DELETE /v1beta1/{name}`: Deletes a budget.
- `billingbudgets.billingAccounts.budgets.patch` — `PATCH /v1beta1/{name}`: Updates a budget and returns the updated budget.
- `billingbudgets.billingAccounts.budgets.list` — `GET /v1beta1/{parent}/budgets`: Returns a list of budgets for a billing account.
- `billingbudgets.billingAccounts.budgets.create` — `POST /v1beta1/{parent}/budgets`: Creates a new budget.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-billingbudgets-v1beta1-openapi/`.
