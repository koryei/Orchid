---
name: apisguru-apis-netlify-com-2-16-0-swagger
description: Call the Netlify's API documentation API (version 2.16.0, 120 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-netlify.com-2.16.0-swagger. Use when a task mentions Netlify's API documentation or operations such as listAccountsForUser, createAccount, listAccountTypesForUser.
---

# Netlify's API documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Netlify's API documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-netlify.com-2.16.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-netlify.com-2.16.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.netlify.com/api/v1`.
4. Authentication: OAuth 2.0 (`netlifyAuth`).

## Operations (25 of 120 shown)

- `listAccountsForUser` — `GET /accounts`
- `createAccount` — `POST /accounts`
- `listAccountTypesForUser` — `GET /accounts/types`
- `getAccount` — `GET /accounts/{account_id}`
- `updateAccount` — `PUT /accounts/{account_id}`
- `cancelAccount` — `DELETE /accounts/{account_id}`
- `listAccountAuditEvents` — `GET /accounts/{account_id}/audit`
- `getEnvVars` — `GET /accounts/{account_id}/env`: Returns all environment variables for an account or site.
- `createEnvVars` — `POST /accounts/{account_id}/env`: Creates new environment variables.
- `getEnvVar` — `GET /accounts/{account_id}/env/{key}`: Returns an individual environment variable.
- `updateEnvVar` — `PUT /accounts/{account_id}/env/{key}`: Updates an existing environment variable and all of its values.
- `deleteEnvVar` — `DELETE /accounts/{account_id}/env/{key}`: Deletes an environment variable.
- `setEnvVarValue` — `PATCH /accounts/{account_id}/env/{key}`: Updates or creates a new value for an existing environment variable.
- `deleteEnvVarValue` — `DELETE /accounts/{account_id}/env/{key}/value/{id}`: Deletes a specific environment variable value.
- `listPaymentMethodsForUser` — `GET /billing/payment_methods`
- `getSiteBuild` — `GET /builds/{build_id}`
- `updateSiteBuildLog` — `POST /builds/{build_id}/log`
- `notifyBuildStart` — `POST /builds/{build_id}/start`
- `listDeployKeys` — `GET /deploy_keys`
- `createDeployKey` — `POST /deploy_keys`
- `getDeployKey` — `GET /deploy_keys/{key_id}`
- `deleteDeployKey` — `DELETE /deploy_keys/{key_id}`
- `getDeploy` — `GET /deploys/{deploy_id}`
- `deleteDeploy` — `DELETE /deploys/{deploy_id}`
- `cancelSiteDeploy` — `POST /deploys/{deploy_id}/cancel`

## Verify

Run `bun test` inside `packages/apisguru-apis-netlify.com-2.16.0-swagger/`.
