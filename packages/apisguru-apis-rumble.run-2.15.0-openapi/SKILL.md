---
name: apisguru-apis-rumble-run-2-15-0-openapi
description: Call the Rumble API (deprecated) API (version 2.15.0, 116 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rumble.run-2.15.0-openapi. Use when a task mentions Rumble API (deprecated) or operations such as getAccountAgents, getAccountCredentials, createAccountCredential.
---

# Rumble API (deprecated)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rumble API (deprecated) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rumble.run-2.15.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rumble.run-2.15.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://console.rumble.run/api/v1.0`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (25 of 116 shown)

- `getAccountAgents` — `GET /account/agents`: Get all agents across all organizations
- `getAccountCredentials` — `GET /account/credentials`: Get all account credentials
- `createAccountCredential` — `PUT /account/credentials`: Create a new credential
- `getAccountCredential` — `GET /account/credentials/{credential_id}`: Get credential details
- `removeAccountCredential` — `DELETE /account/credentials/{credential_id}`: Remove this credential
- `exportEventsJSON` — `GET /account/events.json`: System event log as JSON
- `exportEventsJSONL` — `GET /account/events.jsonl`: System event log as JSON line-delimited
- `getAccountGroups` — `GET /account/groups`: Get all groups
- `updateAccountGroup` — `PUT /account/groups`: Update an existing group
- `createAccountGroup` — `POST /account/groups`: Create a new group
- `getAccountGroup` — `GET /account/groups/{group_id}`: Get group details
- `removeAccountGroup` — `DELETE /account/groups/{group_id}`: Remove this group
- `getAccountKeys` — `GET /account/keys`: Get all active API keys
- `createAccountKey` — `PUT /account/keys`: Create a new key
- `getAccountKey` — `GET /account/keys/{key_id}`: Get key details
- `removeAccountKey` — `DELETE /account/keys/{key_id}`: Remove this key
- `rotateAccountKey` — `PATCH /account/keys/{key_id}/rotate`: Rotates the key secret
- `getAccountLicense` — `GET /account/license`: Get license details
- `getAccountOrganizations` — `GET /account/orgs`: Get all organization details
- `createAccountOrganization` — `PUT /account/orgs`: Create a new organization
- `getAccountOrganization` — `GET /account/orgs/{org_id}`: Get organization details
- `removeAccountOrganization` — `DELETE /account/orgs/{org_id}`: Remove this organization
- `updateAccountOrganization` — `PATCH /account/orgs/{org_id}`: Update organization details
- `deleteAccountOrganizationExportToken` — `DELETE /account/orgs/{org_id}/exportToken`: Removes the export token from the specified organization
- `rotateAccountOrganizationExportToken` — `PATCH /account/orgs/{org_id}/exportToken/rotate`: Rotates the organization export token and returns the updated organization

## Verify

Run `bun test` inside `packages/apisguru-apis-rumble.run-2.15.0-openapi/`.
