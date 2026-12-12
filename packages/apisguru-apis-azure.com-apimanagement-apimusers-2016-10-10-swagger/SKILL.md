---
name: apisguru-apis-azure-com-apimanagement-apimusers-2016-10-10-c23fb
description: Call the ApiManagementClient API (version 2016-10-10, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimusers-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as UsersListByService, UsersGet, UsersCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimusers-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimusers-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `UsersListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users`: Lists a collection of registered users in the specified service instance.
- `UsersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Gets the details of the user specified by its identifier.
- `UsersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Creates or Updates a user.
- `UsersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Deletes specific user.
- `UsersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}`: Updates the details of the user specified by its identifier.
- `UsersGenerateSsoUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/generateSsoUrl`: Retrieves a redirection URL containing an authentication token for signing a given user into the…
- `UserGroupsListByUsers` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/groups`: Lists all user groups.
- `UserIdentitiesListByUsers` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/identities`: Lists all user identities.
- `UserSubscriptionsListByUsers` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/subscriptions`: Lists the collection of subscriptions of the specified user.
- `UsersGetSharedAccessToken` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{uid}/token`: Gets the Shared Access Authorization Token for the User.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimusers-2016-10-10-swagger/`.
