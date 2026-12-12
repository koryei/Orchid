---
name: apisguru-apis-azure-com-containerinstance-containerinstanc-400b5
description: Call the ContainerInstanceManagementClient API (version 2018-10-01, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger. Use when a task mentions ContainerInstanceManagementClient or operations such as OperationsList, ContainerGroupsList, ListCachedImages.
---

# ContainerInstanceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerInstanceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.ContainerInstance/operations`: List the operations for Azure Container Instance service.
- `ContainerGroupsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups`: Get a list of container groups in the specified subscription.
- `ListCachedImages` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages`: Get the list of cached images.
- `ListCapabilities` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities`: Get the list of capabilities of the location.
- `ContainerGroupUsageList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages`: Get the usage for a subscription
- `ContainerGroupsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups`: Get a list of container groups in the specified subscription and resource group.
- `ContainerGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Get the properties of the specified container group.
- `ContainerGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Create or update container groups.
- `ContainerGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Delete the specified container group.
- `ContainerGroupsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Update container groups.
- `ContainerExecuteCommand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec`: Executes a command in a specific container instance.
- `ContainerListLogs` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs`: Get the logs for a specified container instance.
- `ContainerGroupsRestart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart`: Restarts all containers in a container group.
- `ContainerGroupsStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start`: Starts all containers in a container group.
- `ContainerGroupsStop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop`: Stops all containers in a container group.
- `ServiceAssociationLinkDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default`: Delete the container instance service association link for the subnet.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger/`.
