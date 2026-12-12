---
name: apisguru-apis-azure-com-apimanagement-apimusers-2018-01-01-2d26a
description: Call the ApiManagementClient API (version 2018-01-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimusers-2018-01-01-swagger. Use when a task mentions ApiManagementClient or operations such as UserGetIdentity, UserListByService, UserGet.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimusers-2018-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimusers-2018-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `UserGetIdentity` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identity`: Returns calling user identity information.
- `UserListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users`: Lists a collection of registered users in the specified service instance.
- `UserGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Gets the details of the user specified by its identifier.
- `UserCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Creates or Updates a user.
- `UserDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Deletes specific user.
- `UserUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Updates the details of the user specified by its identifier.
- `UserGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Gets the entity state (Etag) version of the user specified by its identifier.
- `UserGenerateSsoUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/generateSsoUrl`: Retrieves a redirection URL containing an authentication token for signing a given user into the…
- `UserGroupList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/groups`: Lists all user groups.
- `UserIdentitiesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/identities`: Lists all user identities.
- `UserSubscriptionList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/subscriptions`: Lists the collection of subscriptions of the specified user.
- `UserGetSharedAccessToken` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/token`: Gets the Shared Access Authorization Token for the User.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimusers-2018-01-01-swagger/`.
