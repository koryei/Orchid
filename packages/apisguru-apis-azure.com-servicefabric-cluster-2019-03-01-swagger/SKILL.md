---
name: apisguru-apis-azure-com-servicefabric-cluster-2019-03-01-swagger
description: Call the Azure Service Fabric Resource Provider API (ServiceFabricManagementClient, version 2019-03-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-swagger. Use when a task mentions Service Fabric clusters, cluster code versions or operations such as Operations_List, Clusters_List, ClusterVersions_List.
---

# ServiceFabricManagementClient

<!-- orchid-docs: polished -->

A small client library for the Azure Service Fabric Resource Provider API: the
service that manages Service Fabric clusters in Azure. It has two parts: a
TypeScript SDK that speaks plain HTTP, and an MCP server that wraps the SDK as
tools an AI assistant can call.

## When to use this

Use it when you need to talk to the ServiceFabricManagementClient API and want a
typed, dependency-free client or ready-made MCP tools instead of writing HTTP
calls by hand.

Concrete requests that should trigger it:

- "List the Service Fabric clusters in my subscription." → `Clusters_List` (`listClusters`, MCP tool `clusters_list`).
- "Which clusters exist in resource group `resRg`?" → `Clusters_ListByResourceGroup` (lowercase `resourcegroups` route).
- "Show me cluster `myCluster` in `resRg`." → `Clusters_Get` (`getCluster`, `clusters_get`).
- "Create the cluster, or update it if it exists." → `Clusters_CreateOrUpdate` (`createOrUpdateCluster`, `clusters_create_or_update`, long running).
- "Change the tags or node types of an existing cluster." → `Clusters_Update` (`updateCluster`, `clusters_update`, long running).
- "Delete cluster `myCluster`." → `Clusters_Delete` (`deleteCluster`, `clusters_delete`).
- "Which Service Fabric runtime versions are available in `eastus`?" → `ClusterVersions_List` (`listClusterVersions`, `cluster_versions_list`).
- "Is version `6.1.480.9494` available in `eastus`?" → `ClusterVersions_Get` (`getClusterVersion`, `cluster_versions_get`).
- "List the versions for the `Windows` (or `Linux`) environment in `eastus`." → `ClusterVersions_ListByEnvironment`.
- "Get version `6.1.480.9494` for the `Windows` environment." → `ClusterVersions_GetByEnvironment`.
- "What can the Service Fabric resource provider do?" → `Operations_List` (`listOperations`, `operations_list`).

Do not use it for other Azure services, and do not use it to talk to the Service
Fabric runtime endpoint of a cluster (the `managementEndpoint` URL). This package
only manages the cluster *resources* through Azure Resource Manager.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id); `OrchidClient` has one method per operation and `createClient` builds one.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer` bundles them into a server with `listTools` and `callTool`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`, `user_impersonation` scope). Pass the token as `accessToken`, either a string or a function that returns one (useful for refresh).
5. Paths: pass `subscriptionId` once to the constructor; pass resource group, cluster name, location, environment and cluster version per call.

## Operations (11)

- `Operations_List` — `GET /providers/Microsoft.ServiceFabric/operations`: Lists all of the available Service Fabric resource provider API operations.
- `Clusters_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters`: Gets the list of Service Fabric cluster resources created in the specified subscription.
- `ClusterVersions_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions`: Gets the list of Service Fabric cluster code versions available for the specified location.
- `ClusterVersions_Get` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}`: Gets information about a Service Fabric cluster code version available in the specified location.
- `ClusterVersions_ListByEnvironment` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions`: Gets the list of Service Fabric cluster code versions available for the specified environment.
- `ClusterVersions_GetByEnvironment` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`: Gets information about a Service Fabric cluster code version available for the specified environment.
- `Clusters_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Gets a Service Fabric cluster resource.
- `Clusters_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Creates or updates a Service Fabric cluster resource.
- `Clusters_Update` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Updates the configuration of a Service Fabric cluster resource.
- `Clusters_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Deletes a Service Fabric cluster resource.
- `Clusters_ListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters`: Gets the list of Service Fabric cluster resources created in the specified resource group.

## Errors and retries

Non-2xx responses throw `ApiError` with `status` and `body`. The client retries
429, 502, 503 and 504 responses (honouring `Retry-After`) and network failures;
tune this with `maxRetries`, `baseDelayMs` and `timeoutMs`. MCP handlers never
throw: they return `{ isError: true }` with the message, prefixed by the HTTP
status when there is one.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-swagger/`.
