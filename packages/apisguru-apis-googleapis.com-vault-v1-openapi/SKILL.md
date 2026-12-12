---
name: apisguru-apis-googleapis-com-vault-v1-openapi
description: Call the Google Vault API API (version v1, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-vault-v1-openapi. Use when a task mentions Google Vault API or operations such as vault.matters.list, vault.matters.create, vault.matters.get.
---

# Google Vault API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Vault API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-vault-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-vault-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vault.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 32 shown)

- `vault.matters.list` — `GET /v1/matters`: Lists matters the requestor has access to.
- `vault.matters.create` — `POST /v1/matters`: Creates a matter with the given name and description.
- `vault.matters.get` — `GET /v1/matters/{matterId}`: Gets the specified matter.
- `vault.matters.update` — `PUT /v1/matters/{matterId}`: Updates the specified matter.
- `vault.matters.delete` — `DELETE /v1/matters/{matterId}`: Deletes the specified matter.
- `vault.matters.exports.list` — `GET /v1/matters/{matterId}/exports`: Lists details about the exports in the specified matter.
- `vault.matters.exports.create` — `POST /v1/matters/{matterId}/exports`: Creates an export.
- `vault.matters.exports.get` — `GET /v1/matters/{matterId}/exports/{exportId}`: Gets an export.
- `vault.matters.exports.delete` — `DELETE /v1/matters/{matterId}/exports/{exportId}`: Deletes an export.
- `vault.matters.holds.list` — `GET /v1/matters/{matterId}/holds`: Lists the holds in a matter.
- `vault.matters.holds.create` — `POST /v1/matters/{matterId}/holds`: Creates a hold in the specified matter.
- `vault.matters.holds.get` — `GET /v1/matters/{matterId}/holds/{holdId}`: Gets the specified hold.
- `vault.matters.holds.update` — `PUT /v1/matters/{matterId}/holds/{holdId}`: Updates the scope (organizational unit or accounts) and query parameters of a hold.
- `vault.matters.holds.delete` — `DELETE /v1/matters/{matterId}/holds/{holdId}`: Removes the specified hold and releases the accounts or organizational unit covered by the hold.
- `vault.matters.holds.accounts.list` — `GET /v1/matters/{matterId}/holds/{holdId}/accounts`: Lists the accounts covered by a hold.
- `vault.matters.holds.accounts.create` — `POST /v1/matters/{matterId}/holds/{holdId}/accounts`: Adds an account to a hold.
- `vault.matters.holds.accounts.delete` — `DELETE /v1/matters/{matterId}/holds/{holdId}/accounts/{accountId}`: Removes an account from a hold.
- `vault.matters.holds.addHeldAccounts` — `POST /v1/matters/{matterId}/holds/{holdId}:addHeldAccounts`: Adds accounts to a hold.
- `vault.matters.holds.removeHeldAccounts` — `POST /v1/matters/{matterId}/holds/{holdId}:removeHeldAccounts`: Removes the specified accounts from a hold.
- `vault.matters.savedQueries.list` — `GET /v1/matters/{matterId}/savedQueries`: Lists the saved queries in a matter.
- `vault.matters.savedQueries.create` — `POST /v1/matters/{matterId}/savedQueries`: Creates a saved query.
- `vault.matters.savedQueries.get` — `GET /v1/matters/{matterId}/savedQueries/{savedQueryId}`: Retrieves the specified saved query.
- `vault.matters.savedQueries.delete` — `DELETE /v1/matters/{matterId}/savedQueries/{savedQueryId}`: Deletes the specified saved query.
- `vault.matters.addPermissions` — `POST /v1/matters/{matterId}:addPermissions`: Adds an account as a matter collaborator.
- `vault.matters.close` — `POST /v1/matters/{matterId}:close`: Closes the specified matter.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-vault-v1-openapi/`.
