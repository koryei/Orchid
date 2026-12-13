---
name: apisguru-apis-azure-com-containerservice-managedclusters-2-b72e1
description: Call the ContainerServiceClient API (version 2020-01-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerservice-managedclusters-2020-01-01-swagger. Use when a task mentions ContainerServiceClient or operations such as OperationsList, ManagedClustersList, ManagedClustersListByResourceGroup.
---

# ContainerServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerservice-managedclusters-2020-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerservice-managedclusters-2020-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (21)

- `OperationsList` — `GET /providers/Microsoft.ContainerService/operations`: Gets a list of compute operations.
- `ManagedClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`: Gets a list of managed clusters in the specified subscription.
- `ManagedClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`: Lists managed clusters in the specified subscription and resource group.
- `ManagedClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Gets a managed cluster.
- `ManagedClustersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Creates or updates a managed cluster.
- `ManagedClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Deletes a managed cluster.
- `ManagedClustersUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Updates tags on a managed cluster.
- `ManagedClustersGetAccessProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`: Gets an access profile of a managed cluster.
- `AgentPoolsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools`: Gets a list of agent pools in the specified managed cluster.
- `AgentPoolsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}`: Gets the agent pool.
- `AgentPoolsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}`: Creates or updates an agent pool.
- `AgentPoolsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}`: Deletes an agent pool.
- `AgentPoolsGetUpgradeProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}/upgradeProfiles/default`: Gets upgrade profile for an agent pool.
- `AgentPoolsGetAvailableAgentPoolVersions` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/availableAgentPoolVersions`: Gets a list of supported versions for the specified agent pool.
- `ManagedClustersListClusterAdminCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential`: Gets cluster admin credential of a managed cluster.
- `ManagedClustersListClusterMonitoringUserCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterMonitoringUserCredential`: Gets cluster monitoring user credential of a managed cluster.
- `ManagedClustersListClusterUserCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterUserCredential`: Gets cluster user credential of a managed cluster.
- `ManagedClustersResetAADProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile`: Reset AAD Profile of a managed cluster.
- `ManagedClustersResetServicePrincipalProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetServicePrincipalProfile`: Reset Service Principal Profile of a managed cluster.
- `ManagedClustersRotateClusterCertificates` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/rotateClusterCertificates`: Rotate certificates of a managed cluster.
- `ManagedClustersGetUpgradeProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default`: Gets upgrade profile for a managed cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerservice-managedclusters-2020-01-01-swagger/`.
