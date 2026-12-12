---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-8422e
description: Call the ApiManagementClient API (version 2017-03-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimusers. Use when a task mentions ApiManagementClient or operations such as UserList, UserGet, UserCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimusers/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimusers/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (10)

- `UserList` — `GET /users`: Lists a collection of registered users in the specified service instance.
- `UserGet` — `GET /users/{uid}`: Gets the details of the user specified by its identifier.
- `UserCreateOrUpdate` — `PUT /users/{uid}`: Creates or Updates a user.
- `UserDelete` — `DELETE /users/{uid}`: Deletes specific user.
- `UserUpdate` — `PATCH /users/{uid}`: Updates the details of the user specified by its identifier.
- `UserGenerateSsoUrl` — `POST /users/{uid}/generateSsoUrl`: Retrieves a redirection URL containing an authentication token for signing a given user into the…
- `UserGroupList` — `GET /users/{uid}/groups`: Lists all user groups.
- `UserSubscriptionList` — `GET /users/{uid}/subscriptions`: Lists the collection of subscriptions of the specified user.
- `UserIdentitiesList` — `GET /users/{uid}/identities`: Lists all user identities.
- `UserGetSharedAccessToken` — `POST /users/{uid}/token`: Gets the Shared Access Authorization Token for the User.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimusers/`.
