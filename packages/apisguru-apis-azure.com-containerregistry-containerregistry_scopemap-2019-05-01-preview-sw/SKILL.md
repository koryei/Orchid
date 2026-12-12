---
name: apisguru-apis-azure-com-containerregistry-containerregistr-77d38
description: Call the ContainerRegistryManagementClient API (version 2019-05-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-containerregistryscopemap-2019-05-01-preview-sw. Use when a task mentions ContainerRegistryManagementClient or operations such as RegistriesGenerateCredentials, ScopeMapsList, ScopeMapsGet.
---

# ContainerRegistryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerRegistryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-containerregistry_scopemap-2019-05-01-preview-sw/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-containerregistry_scopemap-2019-05-01-preview-sw/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `RegistriesGenerateCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/generateCredentials`: Generate keys for a token of a specified container registry.
- `ScopeMapsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scopeMaps`: Lists all the scope maps for the specified container registry.
- `ScopeMapsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scopeMaps/{scopeMapName}`: Gets the properties of the specified scope map.
- `ScopeMapsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scopeMaps/{scopeMapName}`: Creates a scope map for a container registry with the specified parameters.
- `ScopeMapsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scopeMaps/{scopeMapName}`: Deletes a scope map from a container registry.
- `ScopeMapsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scopeMaps/{scopeMapName}`: Updates a scope map with the specified parameters.
- `TokensList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tokens`: Lists all the tokens for the specified container registry.
- `TokensGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tokens/{tokenName}`: Gets the properties of the specified token.
- `TokensCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tokens/{tokenName}`: Creates a token for a container registry with the specified parameters.
- `TokensDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tokens/{tokenName}`: Deletes a token from a container registry.
- `TokensUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tokens/{tokenName}`: Updates a token with the specified parameters.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-containerregistry_scopemap-2019-05-01-preview-sw/`.
