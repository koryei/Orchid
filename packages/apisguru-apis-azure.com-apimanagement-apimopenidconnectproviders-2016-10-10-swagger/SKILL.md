---
name: apisguru-apis-azure-com-apimanagement-apimopenidconnectpro-785c1
description: Call the ApiManagementClient API (version 2016-10-10, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as OpenIdConnectProvidersListByService, OpenIdConnectProvidersGet, OpenIdConnectProvidersCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `OpenIdConnectProvidersListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders`: Lists all OpenID Connect Providers.
- `OpenIdConnectProvidersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Gets specific OpenID Connect Provider.
- `OpenIdConnectProvidersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Creates or updates the OpenID Connect Provider.
- `OpenIdConnectProvidersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Deletes specific OpenID Connect Provider of the API Management service instance.
- `OpenIdConnectProvidersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Updates the specific OpenID Connect Provider.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2016-10-10-swagger/`.
