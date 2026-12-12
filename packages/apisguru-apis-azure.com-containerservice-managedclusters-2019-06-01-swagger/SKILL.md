---
name: apisguru-apis-azure-com-containerservice-managedclusters-2-b49a4
description: Call the ContainerServiceClient API (version 2019-06-01, 19 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-azure.com-containerservice-managedclusters-2019-06-01-swagger. Use when a task mentions ContainerServiceClient, Azure Kubernetes Service (AKS) clusters, agent pools, kubeconfig credentials or operations such as OperationsList, ManagedClustersList, ManagedClustersGet.
---

# ContainerServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerServiceClient API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical trigger phrases, each mapped to a real operation:

| The user asks for | Use |
|---|---|
| "list the managed clusters in my subscription" | `managedClustersList` / `managed_clusters_list` |
| "show the clusters in resource group rg1" | `managedClustersListByResourceGroup` / `managed_clusters_list_by_resource_group` |
| "get cluster clustername1" or "describe my AKS cluster" | `managedClustersGet` / `managed_clusters_get` |
| "create a cluster" or "update this cluster definition" | `managedClustersCreateOrUpdate` / `managed_clusters_create_or_update` |
| "tag the cluster" or "change the cluster tags" | `managedClustersUpdateTags` / `managed_clusters_update_tags` |
| "delete the cluster" | `managedClustersDelete` / `managed_clusters_delete` |
| "give me the kubeconfig" or "fetch the cluster user credentials" | `managedClustersListClusterUserCredentials` / `managed_clusters_list_cluster_user_credentials` |
| "get admin credentials" | `managedClustersListClusterAdminCredentials` / `managed_clusters_list_cluster_admin_credentials` |
| "get the access profile for role clusterUser" | `managedClustersGetAccessProfile` / `managed_clusters_get_access_profile` |
| "which versions can I upgrade this cluster to" | `managedClustersGetUpgradeProfile` / `managed_clusters_get_upgrade_profile` |
| "list the agent pools" or "how many node pools do I have" | `agentPoolsList` / `agent_pools_list` |
| "get agent pool nodepool1" | `agentPoolsGet` / `agent_pools_get` |
| "scale the agent pool" or "add a node pool" | `agentPoolsCreateOrUpdate` / `agent_pools_create_or_update` |
| "delete the agent pool" | `agentPoolsDelete` / `agent_pools_delete` |
| "which Kubernetes versions are available for this pool" | `agentPoolsGetAvailableAgentPoolVersions` / `agent_pools_get_available_agent_pool_versions` |
| "upgrade profile of the agent pool" | `agentPoolsGetUpgradeProfile` / `agent_pools_get_upgrade_profile` |
| "reset the AAD profile" | `managedClustersResetAADProfile` / `managed_clusters_reset_aad_profile` |
| "reset the service principal" | `managedClustersResetServicePrincipalProfile` / `managed_clusters_reset_service_principal_profile` |
| "what operations does this provider support" | `operationsList` / `operations_list` |

Do not use it for plain Kubernetes API calls against a cluster (`kubectl` work). This package manages clusters; it does not run workloads inside them.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerservice-managedclusters-2019-06-01-swagger/src/client.ts`. Create it with `createClient({ accessToken })` or `new OrchidClient(...)`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerservice-managedclusters-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema; call one with `MCP_SERVER.callTool(name, input)`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 through Azure Active Directory (the `azure_auth` scheme, scope `user_impersonation`). Pass a bearer token, or an `accessTokenProvider` that fetches one.
5. Every call needs `subscriptionId`, and most need `resourceGroupName` and `resourceName`. Agent pool calls also need `agentPoolName`.

## Operations (19)

- `OperationsList` - `GET /providers/Microsoft.ContainerService/operations`: Gets a list of compute operations.
- `ManagedClustersList` - `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`: Gets a list of managed clusters in the specified subscription.
- `ManagedClustersListByResourceGroup` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`: Lists managed clusters in the specified subscription and resource group.
- `ManagedClustersGet` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Gets a managed cluster.
- `ManagedClustersCreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Creates or updates a managed cluster.
- `ManagedClustersUpdateTags` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Updates tags on a managed cluster.
- `ManagedClustersDelete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Deletes a managed cluster.
- `ManagedClustersGetAccessProfile` - `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`: Gets an access profile of a managed cluster.
- `AgentPoolsList` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools`: Gets a list of agent pools in the specified managed cluster.
- `AgentPoolsGet` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}`: Gets the agent pool.
- `AgentPoolsCreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}`: Creates or updates an agent pool.
- `AgentPoolsDelete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}`: Deletes an agent pool.
- `AgentPoolsGetUpgradeProfile` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}/upgradeProfiles/default`: Gets upgrade profile for an agent pool.
- `AgentPoolsGetAvailableAgentPoolVersions` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/availableAgentPoolVersions`: Gets a list of supported versions for the specified agent pool.
- `ManagedClustersListClusterAdminCredentials` - `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential`: Gets cluster admin credential of a managed cluster.
- `ManagedClustersListClusterUserCredentials` - `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterUserCredential`: Gets cluster user credential of a managed cluster.
- `ManagedClustersResetAADProfile` - `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile`: Reset AAD Profile of a managed cluster.
- `ManagedClustersResetServicePrincipalProfile` - `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetServicePrincipalProfile`: Reset Service Principal Profile of a managed cluster.
- `ManagedClustersGetUpgradeProfile` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default`: Gets upgrade profile for a managed cluster.

## Safety notes

- Credential calls (`listClusterAdminCredential`, `listClusterUserCredential`, `listCredential`) return kubeconfigs. Treat the result as a secret and do not print or log it.
- Delete operations cannot be undone. Confirm the subscription, resource group and cluster name before calling them.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerservice-managedclusters-2019-06-01-swagger/`.
