---
name: azure-apimanagement-resource-manager-microsoft-apimanageme-8690c
description: Call the ApiManagementClient API (version 2023-05-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-41. Use when a task mentions ApiManagementClient or operations such as OpenIdConnectProviderListByService, OpenIdConnectProviderGet, OpenIdConnectProviderCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-41/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-41/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OpenIdConnectProviderListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders`: Lists of all the OpenId Connect Providers.
- `OpenIdConnectProviderGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Gets specific OpenID Connect Provider without secrets.
- `OpenIdConnectProviderCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Creates or updates the OpenID Connect Provider.
- `OpenIdConnectProviderDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Deletes specific OpenID Connect Provider of the API Management service instance.
- `OpenIdConnectProviderUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Updates the specific OpenID Connect Provider.
- `OpenIdConnectProviderGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}`: Gets the entity state (Etag) version of the openIdConnectProvider specified by its identifier.
- `OpenIdConnectProviderListSecrets` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets`: Gets the client secret details of the OpenID Connect Provider.

## Verify

Run `bun test` inside `packages/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-41/`.
