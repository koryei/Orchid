---
name: apisguru-apis-azure-com-containerinstance-containerinstanc-400b5
description: Call the ContainerInstanceManagementClient API (version 2018-10-01, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger. Use when a task mentions ContainerInstanceManagementClient or operations such as OperationsList, ContainerGroupsList, ListCachedImages.
---

# ContainerInstanceManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the ContainerInstanceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that point to this package:

- "list my Azure container groups" or "what container groups exist in this subscription" → `ContainerGroupsList`, `ContainerGroupsListByResourceGroup`.
- "show the details of container group demo1" → `ContainerGroupsGet`.
- "create a container group" or "change the image of a container group" → `ContainerGroupsCreateOrUpdate`, `ContainerGroupsUpdate`.
- "delete the container group" → `ContainerGroupsDelete`.
- "start / stop / restart the containers" → `ContainerGroupsStart`, `ContainerGroupsStop`, `ContainerGroupsRestart`.
- "tail the logs of container1" → `ContainerListLogs`.
- "run a shell command inside a container" → `ContainerExecuteCommand`.
- "which CPU, GPU and memory sizes are available in westus", "which images are cached", "how much of the subscription quota is used" → `ListCapabilities`, `ListCachedImages`, `ContainerGroupUsageList`.
- "what can the Container Instance API do" → `OperationsList`.
- "unblock subnet deletion" → `ServiceAssociationLinkDelete`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger/src/client.ts`. The `ContainerInstanceClient` class has one method per operation, and `SDK_ENDPOINTS` lists every operation (method, path, operation id). Build it with `new ContainerInstanceClient(options)` or `createClient(options)`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://management.azure.com`. Pass `baseUrl` to point the client somewhere else.
4. Authentication: OAuth 2.0 (`azure_auth`, scope `user_impersonation`). Pass `token`, or a `tokenProvider` function that returns a fresh token.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger";

const client = createClient({ token: process.env.AZURE_TOKEN });
const logs = await client.listLogs("subscription-id", "demo", "demo1", "container1", { tail: 10 });
console.log(logs.content);
```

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
