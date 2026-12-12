---
name: apisguru-apis-azure-com-servicefabricmesh-2018-09-01-previ-a1383
description: Call the SeaBreezeManagementClient API (version 2018-09-01-preview, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger. Use when a task mentions SeaBreezeManagementClient or operations such as OperationsList, ApplicationListBySubscription, GatewayListBySubscription.
---

# SeaBreezeManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SeaBreezeManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 36 shown)

- `OperationsList` — `GET /providers/Microsoft.ServiceFabricMesh/operations`: Lists all of the available operations.
- `ApplicationListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/applications`: Gets all the application resources in a given subscription.
- `GatewayListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/gateways`: Gets all the gateway resources in a given subscription.
- `NetworkListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/networks`: Gets all the network resources in a given subscription.
- `SecretListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/secrets`: Gets all the secret resources in a given subscription.
- `VolumeListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabricMesh/volumes`: Gets all the volume resources in a given subscription.
- `ApplicationListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications`: Gets all the application resources in a given resource group.
- `ApplicationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}`: Gets the application resource with the given name.
- `ApplicationCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}`: Creates or updates an application resource.
- `ApplicationDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}`: Deletes the application resource.
- `ServiceList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}/services`: Lists all the service resources.
- `ServiceGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}/services/{serviceResourceName}`: Gets the service resource with the given name.
- `ServiceReplicaList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}/services/{serviceResourceName}/replicas`: Gets replicas of a given service.
- `ServiceReplicaGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}/services/{serviceResourceName}/replicas/{replicaName}`: Gets the given replica of the service of an application.
- `CodePackageGetContainerLogs` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/applications/{applicationResourceName}/services/{serviceResourceName}/replicas/{replicaName}/codePackages/{codePackageName}/logs`: Gets the logs from the container.
- `GatewayListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways`: Gets all the gateway resources in a given resource group.
- `GatewayGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways/{gatewayResourceName}`: Gets the gateway resource with the given name.
- `GatewayCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways/{gatewayResourceName}`: Creates or updates a gateway resource.
- `GatewayDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/gateways/{gatewayResourceName}`: Deletes the gateway resource.
- `NetworkListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks`: Gets all the network resources in a given resource group.
- `NetworkGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkResourceName}`: Gets the network resource with the given name.
- `NetworkCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkResourceName}`: Creates or updates a network resource.
- `NetworkDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/networks/{networkResourceName}`: Deletes the network resource.
- `SecretListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/secrets`: Gets all the secret resources in a given resource group.
- `SecretGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabricMesh/secrets/{secretResourceName}`: Gets the secret resource with the given name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/`.
