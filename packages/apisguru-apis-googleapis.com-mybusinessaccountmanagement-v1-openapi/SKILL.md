---
name: apisguru-apis-googleapis-com-mybusinessaccountmanagement-v-d2911
description: Call the My Business Account Management API API (version v1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessaccountmanagement-v1-openapi. Use when a task mentions My Business Account Management API or operations such as mybusinessaccountmanagement.accounts.list, mybusinessaccountmanagement.accounts.create, mybusinessaccountmanagement.accounts.get.
---

# My Business Account Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Account Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessaccountmanagement-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessaccountmanagement-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessaccountmanagement.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (11)

- `mybusinessaccountmanagement.accounts.list` — `GET /v1/accounts`: Lists all of the accounts for the authenticated user.
- `mybusinessaccountmanagement.accounts.create` — `POST /v1/accounts`: Creates an account with the specified name and type under the given parent.
- `mybusinessaccountmanagement.accounts.get` — `GET /v1/{name}`: Gets the specified account.
- `mybusinessaccountmanagement.locations.admins.delete` — `DELETE /v1/{name}`: Removes the specified admin as a manager of the specified location.
- `mybusinessaccountmanagement.locations.admins.patch` — `PATCH /v1/{name}`: Updates the Admin for the specified location.
- `mybusinessaccountmanagement.accounts.invitations.accept` — `POST /v1/{name}:accept`: Accepts the specified invitation.
- `mybusinessaccountmanagement.accounts.invitations.decline` — `POST /v1/{name}:decline`: Declines the specified invitation.
- `mybusinessaccountmanagement.locations.transfer` — `POST /v1/{name}:transfer`: Moves a location from an account that the user owns to another account that the same user…
- `mybusinessaccountmanagement.locations.admins.list` — `GET /v1/{parent}/admins`: Lists all of the admins for the specified location.
- `mybusinessaccountmanagement.locations.admins.create` — `POST /v1/{parent}/admins`: Invites the specified user to become an administrator for the specified location.
- `mybusinessaccountmanagement.accounts.invitations.list` — `GET /v1/{parent}/invitations`: Lists pending invitations for the specified account.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessaccountmanagement-v1-openapi/`.
