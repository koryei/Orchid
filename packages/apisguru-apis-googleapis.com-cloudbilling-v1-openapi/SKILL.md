---
name: apisguru-apis-googleapis-com-cloudbilling-v1-openapi
description: Call the Cloud Billing API API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudbilling-v1-openapi. Use when a task mentions Cloud Billing API or operations such as cloudbilling.billingAccounts.list, cloudbilling.billingAccounts.create, cloudbilling.services.list.
---

# Cloud Billing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Billing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudbilling-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudbilling-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudbilling.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `cloudbilling.billingAccounts.list` — `GET /v1/billingAccounts`: Lists the billing accounts that the current authenticated user has permission to…
- `cloudbilling.billingAccounts.create` — `POST /v1/billingAccounts`: This method creates billing subaccounts(https://cloud.google.com/billing/docs/conceptssubaccounts).
- `cloudbilling.services.list` — `GET /v1/services`: Lists all public cloud services.
- `cloudbilling.organizations.billingAccounts.move` — `GET /v1/{destinationParent}/{name}:move`: Changes which parent organization a billing account belongs to.
- `cloudbilling.billingAccounts.get` — `GET /v1/{name}`: Gets information about a billing account.
- `cloudbilling.billingAccounts.patch` — `PATCH /v1/{name}`: Updates a billing account's fields.
- `cloudbilling.projects.getBillingInfo` — `GET /v1/{name}/billingInfo`: Gets the billing information for a project.
- `cloudbilling.projects.updateBillingInfo` — `PUT /v1/{name}/billingInfo`: Sets or updates the billing account associated with a project.
- `cloudbilling.billingAccounts.projects.list` — `GET /v1/{name}/projects`: Lists the projects associated with a billing account.
- `cloudbilling.billingAccounts.move` — `POST /v1/{name}:move`: Changes which parent organization a billing account belongs to.
- `cloudbilling.organizations.billingAccounts.list` — `GET /v1/{parent}/billingAccounts`: Lists the billing accounts that the current authenticated user has permission to…
- `cloudbilling.organizations.billingAccounts.create` — `POST /v1/{parent}/billingAccounts`: This method creates billing subaccounts(https://cloud.google.com/billing/docs/conceptssubaccounts).
- `cloudbilling.services.skus.list` — `GET /v1/{parent}/skus`: Lists all publicly available SKUs for a given cloud service.
- `cloudbilling.billingAccounts.subAccounts.list` — `GET /v1/{parent}/subAccounts`: Lists the billing accounts that the current authenticated user has permission to…
- `cloudbilling.billingAccounts.subAccounts.create` — `POST /v1/{parent}/subAccounts`: This method creates billing subaccounts(https://cloud.google.com/billing/docs/conceptssubaccounts).
- `cloudbilling.billingAccounts.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a billing account.
- `cloudbilling.billingAccounts.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy for a billing account.
- `cloudbilling.billingAccounts.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Tests the access control policy for a billing account.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudbilling-v1-openapi/`.
