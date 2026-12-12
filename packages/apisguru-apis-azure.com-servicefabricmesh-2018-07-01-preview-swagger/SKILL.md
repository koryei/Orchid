---
name: apisguru-apis-azure-com-servicefabricmesh-2018-07-01-previ-3a3b3
description: Call the SeaBreezeManagementClient API (version 2018-07-01-preview, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger. Use when a task mentions SeaBreezeManagementClient or operations such as OperationsList, ApplicationListBySubscription, NetworkListBySubscription.
---

# SeaBreezeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SeaBreezeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (21)

- `OperationsList` — `GET /providers/Microsoft.ServiceFabricMesh/operations`: Lists all of the available operations.
- `ApplicationListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`: Gets all the application resources in a given subscription.
- `NetworkListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`: Gets all the network resources in a given subscription.
- `VolumeListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`: Gets all the volume resources in a given subscription.
- `ApplicationListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`: Gets all the application resources in a given resource group.
- `ApplicationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`: Gets the application resource.
- `ApplicationCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`: Creates or updates an application resource.
- `ApplicationDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}`: Deletes the application resource.
- `ServiceListByApplicationName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services`: Gets services of a given application.
- `ServiceGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}`: Gets the properties of the service.
- `ReplicaListByServiceName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas`: Gets replicas of a given service.
- `ReplicaGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}`: Gets a specific replica of a given service.
- `CodePackageGetContainerLog` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationName}/services/{serviceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs`: Gets the logs for the container.
- `NetworkListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks`: Gets all the network resources in a given resource group.
- `NetworkGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}`: Gets the network resource.
- `NetworkCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}`: Creates or updates a network resource.
- `NetworkDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkName}`: Deletes the network resource.
- `VolumeListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes`: Gets all the volume resources in a given resource group.
- `VolumeGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}`: Gets the volume resource.
- `VolumeCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}`: Creates or updates a volume resource.
- `VolumeDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/volumes/{volumeName}`: Deletes the volume resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabricmesh-2018-07-01-preview-swagger/`.
