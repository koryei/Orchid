---
name: apisguru-apis-azure-com-containerinstance-containerinstanc-3a4b0
description: Call the ContainerInstanceManagementClient API (version 2018-02-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerinstance-containerinstance-2018-02-01-preview-swagger. Use when a task mentions ContainerInstanceManagementClient or operations such as OperationsList, ContainerGroupsList, ContainerGroupUsageList.
---

# ContainerInstanceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerInstanceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `OperationsList` — `GET /providers/Microsoft.ContainerInstance/operations`: List the operations for Azure Container Instance service.
- `ContainerGroupsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups`: Get a list of container groups in the specified subscription.
- `ContainerGroupUsageList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages`: Get the usage for a subscription
- `ContainerGroupsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups`: Get a list of container groups in the specified subscription and resource group.
- `ContainerGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Get the properties of the specified container group.
- `ContainerGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Create or update container groups.
- `ContainerGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Delete the specified container group.
- `ContainerGroupsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`: Update container groups.
- `StartContainerLaunchExec` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec`: Starts the exec command for a specific container instance.
- `ContainerLogsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs`: Get the logs for a specified container instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-02-01-preview-swagger/`.
