---
name: apisguru-apis-sinao-app-1-1-0-openapi
description: Call the Sinao API API (version 1.1.0, 281 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sinao.app-1.1.0-openapi. Use when a task mentions Sinao API or operations such as app.list, app.create, app.policies.registration.get.
---

# Sinao API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sinao API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sinao.app-1.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sinao.app-1.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.sinao.app/v1`.
4. Authentication: HTTP Basic (`alwaysallowed`), HTTP Bearer (`apikey`), HTTP Basic (`isadmin`).

## Operations (25 of 281 shown)

- `app.list` — `GET /apps`: List apps
- `app.create` — `POST /apps`: Create an app
- `app.policies.registration.get` — `GET /apps/access/invite/{accessToken}`: Get invitation informations
- `app.policies.registration.delete` — `DELETE /apps/access/invite/{accessToken}`: Delete an invitation from token
- `app.policies.registration.register` — `POST /apps/access/invite/{accessToken}/register`: Create an User by invitation
- `app.get` — `GET /apps/{appId}`: Get an app
- `app.policies.list` — `GET /apps/{appId}/access`: Get policies for an app
- `app.policies.invitations.list` — `GET /apps/{appId}/access/invite`: List invitations
- `app.policies.invitations.create` — `POST /apps/{appId}/access/invite`: Invite an user
- `app.policies.invitations.delete` — `DELETE /apps/{appId}/access/invite/{id}`: Delete an invitation
- `app.policies.profiles.list` — `GET /apps/{appId}/access/profiles`: Get profiles
- `app.policies.get` — `GET /apps/{appId}/access/{userId}`: Get police for an user
- `app.policies.update` — `POST /apps/{appId}/access/{userId}`: Update police for an user
- `app.policies.delete` — `DELETE /apps/{appId}/access/{userId}`: Delete police for an user
- `app.accounting.categories.list` — `GET /apps/{appId}/accountcategories/`: List categories
- `app.accounting.categories.create` — `POST /apps/{appId}/accountcategories/`: Create a category
- `app.accounting.categories.get` — `GET /apps/{appId}/accountcategories/{id}`: Get a category
- `app.accounting.categories.update` — `POST /apps/{appId}/accountcategories/{id}`: Update a category
- `app.accounting.categories.delete` — `DELETE /apps/{appId}/accountcategories/{id}`: Remove a category
- `app.accounting.entries.list` — `GET /apps/{appId}/accounting_entries/`: List accounting entries
- `app.accounting.accounts.list` — `GET /apps/{appId}/accounts/`: List Account
- `app.accounting.accounts.create` — `POST /apps/{appId}/accounts/`: Create a Account
- `app.accounting.accounts.batch` — `POST /apps/{appId}/accounts/batch`: Create many accounts
- `app.accounting.accounts.get` — `GET /apps/{appId}/accounts/{id}`: Get a Account
- `app.accounting.accounts.update` — `POST /apps/{appId}/accounts/{id}`: Update a Account

## Verify

Run `bun test` inside `packages/apisguru-apis-sinao.app-1.1.0-openapi/`.
