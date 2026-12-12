---
name: apisguru-apis-azure-com-containerregistry-2019-12-01-previ-a8843
description: Call the ContainerRegistryManagementClient API (version 2019-12-01-preview, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-2019-12-01-preview-swagger. Use when a task mentions ContainerRegistryManagementClient or operations such as OperationsList, RegistriesCheckNameAvailability, RegistriesList.
---

# ContainerRegistryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerRegistryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-2019-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-2019-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25)

- `OperationsList` — `GET /providers/Microsoft.ContainerRegistry/operations`: Lists all of the available Azure Container Registry REST API operations.
- `RegistriesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability`: Checks whether the container registry name is available for use.
- `RegistriesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries`: Lists all the container registries under the specified subscription.
- `RegistriesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries`: Lists all the container registries under the specified resource group.
- `RegistriesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Gets the properties of the specified container registry.
- `RegistriesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Creates a container registry with the specified parameters.
- `RegistriesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Deletes a container registry.
- `RegistriesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Updates a container registry with the specified parameters.
- `RegistriesImportImage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/importImage`: Copies an image to this container registry from the specified container registry.
- `RegistriesListCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listCredentials`: Lists the login credentials for the specified container registry.
- `RegistriesListUsages` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listUsages`: Gets the quota usages for the specified container registry.
- `RegistriesRegenerateCredential` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/regenerateCredential`: Regenerates one of the login credentials for the specified container registry.
- `ReplicationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications`: Lists all the replications for the specified container registry.
- `ReplicationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Gets the properties of the specified replication.
- `ReplicationsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Creates a replication for a container registry with the specified parameters.
- `ReplicationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Deletes a replication from a container registry.
- `ReplicationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Updates a replication for a container registry with the specified parameters.
- `WebhooksList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks`: Lists all the webhooks for the specified container registry.
- `WebhooksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Gets the properties of the specified webhook.
- `WebhooksCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Creates a webhook for a container registry with the specified parameters.
- `WebhooksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Deletes a webhook from a container registry.
- `WebhooksUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Updates a webhook with the specified parameters.
- `WebhooksGetCallbackConfig` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/getCallbackConfig`: Gets the configuration of service URI and custom headers for the webhook.
- `WebhooksListEvents` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/listEvents`: Lists recent events for the specified webhook.
- `WebhooksPing` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/ping`: Triggers a ping event to be sent to the webhook.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-2019-12-01-preview-swagger/`.
