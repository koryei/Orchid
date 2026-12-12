---
name: apisguru-apis-azure-com-containerregistry-2019-05-01-swagger
description: Call the ContainerRegistryManagementClient API (version 2019-05-01, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerregistry-2019-05-01-swagger. Use when a task mentions ContainerRegistryManagementClient or operations such as OperationsList, RegistriesCheckNameAvailability, RegistriesList.
---

# ContainerRegistryManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the ContainerRegistryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the container registries in my Azure subscription." → `registriesList`
- "List the registries in resource group `myResourceGroup`." → `registriesListByResourceGroup`
- "Is the registry name `myRegistry` available?" → `registriesCheckNameAvailability`
- "Show me (or create, update, delete) the registry `myRegistry`." → `registriesGet`, `registriesCreate`, `registriesUpdate`, `registriesDelete`
- "How much quota does `myRegistry` use?" → `registriesListUsages`
- "Give me the login credentials for `myRegistry`", or "rotate its password." → `registriesListCredentials`, `registriesRegenerateCredential`
- "Copy this image from another registry into `myRegistry`." → `registriesImportImage`
- "Add a geo-replication to `myRegistry`." → `replicationsList`, `replicationsGet`, `replicationsCreate`, `replicationsUpdate`, `replicationsDelete`
- "Create (or list, update, delete) a webhook on `myRegistry`." → `webhooksList`, `webhooksGet`, `webhooksCreate`, `webhooksUpdate`, `webhooksDelete`
- "Show the webhook callback config", "which events did the webhook receive?", or "ping the webhook." → `webhooksGetCallbackConfig`, `webhooksListEvents`, `webhooksPing`
- "Which Azure Container Registry operations exist?" → `operationsList`

Do not use it for the registry's data plane (pushing or pulling images with `docker`). This package only manages registries, their replicas and their webhooks.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerregistry-2019-05-01-swagger/src/client.ts`. `OrchidClient` has one method per operation, and `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerregistry-2019-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, named after the operation in snake case (for example `registries_get`).
3. Base URL: `https://management.azure.com`.
4. Authentication: a bearer token from Azure Active Directory (the spec's `azure_auth` OAuth 2.0 scheme). Pass it as `accessToken`, or wrap `fetch` with `authorizedFetch` and a `TokenSource` from `src/auth.ts` so an expired token is refreshed once and the request replayed.
5. Every request sends the `api-version` query parameter, default `2019-05-01`.
6. Responses that are retryable (HTTP 429, 502, 503, 504) are retried with backoff; `Retry-After` is honoured. Non-2xx responses throw `ApiError` with `status` and `body`.

## Operations (25)

- `Operations_List` — `GET /providers/Microsoft.ContainerRegistry/operations`: Lists all of the available Azure Container Registry REST API operations.
- `Registries_CheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability`: Checks whether the container registry name is available for use.
- `Registries_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries`: Lists all the container registries under the specified subscription.
- `Registries_ListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries`: Lists all the container registries under the specified resource group.
- `Registries_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Gets the properties of the specified container registry.
- `Registries_Create` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Creates a container registry with the specified parameters.
- `Registries_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Deletes a container registry.
- `Registries_Update` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}`: Updates a container registry with the specified parameters.
- `Registries_ImportImage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/importImage`: Copies an image to this container registry from the specified container registry.
- `Registries_ListCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listCredentials`: Lists the login credentials for the specified container registry.
- `Registries_ListUsages` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listUsages`: Gets the quota usages for the specified container registry.
- `Registries_RegenerateCredential` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/regenerateCredential`: Regenerates one of the login credentials for the specified container registry.
- `Replications_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications`: Lists all the replications for the specified container registry.
- `Replications_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Gets the properties of the specified replication.
- `Replications_Create` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Creates a replication for a container registry with the specified parameters.
- `Replications_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Deletes a replication from a container registry.
- `Replications_Update` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/replications/{replicationName}`: Updates a replication for a container registry with the specified parameters.
- `Webhooks_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks`: Lists all the webhooks for the specified container registry.
- `Webhooks_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Gets the properties of the specified webhook.
- `Webhooks_Create` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Creates a webhook for a container registry with the specified parameters.
- `Webhooks_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Deletes a webhook from a container registry.
- `Webhooks_Update` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}`: Updates a webhook with the specified parameters.
- `Webhooks_GetCallbackConfig` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/getCallbackConfig`: Gets the configuration of service URI and custom headers for the webhook.
- `Webhooks_ListEvents` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/listEvents`: Lists recent events for the specified webhook.
- `Webhooks_Ping` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/webhooks/{webhookName}/ping`: Triggers a ping event to be sent to the webhook.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerregistry-2019-05-01-swagger/`.
