---
name: apisguru-apis-azure-com-containerregistry-2016-06-27-previ-6c2ac
description: Call the ContainerRegistryManagementClient API (version 2016-06-27-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-2016-06-27-preview-swagger. Use when a task mentions ContainerRegistryManagementClient or operations such as RegistriesCheckNameAvailability, RegistriesList, RegistriesListByResourceGroup.
---

# ContainerRegistryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerRegistryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-2016-06-27-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-2016-06-27-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `RegistriesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability`: Checks whether the container registry name is available for use.
- `RegistriesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries`: Lists all the available container registries under the specified subscription.
- `RegistriesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries`: Lists all the available container registries under the specified resource group.
- `RegistriesGetProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Gets the properties of the specified container registry.
- `RegistriesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Creates or updates a container registry with the specified parameters.
- `RegistriesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Deletes a container registry.
- `RegistriesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Updates a container registry with the specified parameters.
- `RegistriesGetCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/getCredentials`: Gets the administrator login credentials for the specified container registry.
- `RegistriesRegenerateCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/regenerateCredentials`: Regenerates the administrator login credentials for the specified container registry.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-2016-06-27-preview-swagger/`.
