---
name: apisguru-apis-azure-com-apimanagement-apimidentityprovider-ae1cb
description: Call the ApiManagementClient API (version 2016-10-10, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimidentityprovider-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as IdentityProvidersListByService, IdentityProvidersGet, IdentityProvidersCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimidentityprovider-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimidentityprovider-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `IdentityProvidersListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders`: Lists a collection of Identity Provider configured in the specified service instance.
- `IdentityProvidersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}`: Gets the configuration details of the identity Provider configured in specified service instance.
- `IdentityProvidersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}`: Creates or Updates the IdentityProvider configuration.
- `IdentityProvidersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}`: Deletes the specified identity provider configuration.
- `IdentityProvidersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}`: Updates an existing IdentityProvider configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimidentityprovider-2016-10-10-swagger/`.
