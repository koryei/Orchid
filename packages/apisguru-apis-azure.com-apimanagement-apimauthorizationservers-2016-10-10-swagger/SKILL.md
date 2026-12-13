---
name: apisguru-apis-azure-com-apimanagement-apimauthorizationser-9e858
description: Call the ApiManagementClient API (version 2016-10-10, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2016-10-10-swagger. Use when a task mentions ApiManagementClient or operations such as AuthorizationServersListByService, AuthorizationServersGet, AuthorizationServersCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2016-10-10-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2016-10-10-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `AuthorizationServersListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers`: Lists a collection of authorization servers defined within a service instance.
- `AuthorizationServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}`: Gets the details of the authorization server specified by its identifier.
- `AuthorizationServersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}`: Creates new authorization server or updates an existing authorization server.
- `AuthorizationServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}`: Deletes specific authorization server instance.
- `AuthorizationServersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}`: Updates the details of the authorization server specified by its identifier.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2016-10-10-swagger/`.
