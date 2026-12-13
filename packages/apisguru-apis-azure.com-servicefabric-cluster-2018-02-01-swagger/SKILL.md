---
name: apisguru-apis-azure-com-servicefabric-cluster-2018-02-01-swagger
description: Call the ServiceFabricManagementClient API (version 2018-02-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger. Use when a task mentions ServiceFabricManagementClient or operations such as OperationsList, ClustersList, ClusterVersionsList.
---

# ServiceFabricManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceFabricManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should bring you here:

- "List the Service Fabric clusters in my subscription." → `clusters_list` / `client.clustersList`.
- "List the Service Fabric clusters in resource group `my-rg`." → `clusters_list_by_resource_group` / `client.clustersListByResourceGroup`.
- "Show me the details of cluster `my-cluster`." → `clusters_get` / `client.clustersGet`.
- "Create a Service Fabric cluster (or update an existing one)." → `clusters_create` / `client.clustersCreate`.
- "Change the tags or node types of a cluster." → `clusters_update` / `client.clustersUpdate`.
- "Delete cluster `my-cluster`." → `clusters_delete` / `client.clustersDelete`.
- "Which Service Fabric runtime versions are available in `eastus`?" → `cluster_versions_list` / `client.clusterVersionsList`.
- "Which versions are available for Windows clusters in `eastus`?" → `cluster_versions_list_by_environment` / `client.clusterVersionsListByEnvironment`.
- "What is version `6.1.480.9494` in `eastus`?" → `cluster_versions_get` / `client.clusterVersionsGet`.
- "What is version `6.1.187.1` for Linux in `eastus`?" → `cluster_versions_get_by_environment` / `client.clusterVersionsGetByEnvironment`.
- "What operations does the Service Fabric resource provider offer?" → `operations_list` / `client.operationsList`.

Do not use it for other Azure services: it only covers the Service Fabric cluster resource provider described by this OpenAPI document.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Construct it with `new OrchidClient({ accessToken, baseUrl, timeoutMs, maxRetries })` or the `createClient(options)` factory.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` exposes `listTools()` and `callTool(name, input)`. Tool handlers return `{ content: [{ type: "text", text }] }`, with `isError: true` for invalid input or a failed HTTP call.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the bearer token as `accessToken`; the client sends `Authorization: Bearer <token>`.

Minimal SDK call:

```ts
import { OrchidClient } from "@orchid/apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger";

const client = new OrchidClient({ accessToken: "<your Azure token>" });
const versions = await client.clusterVersionsList({ subscriptionId: "<subscription id>", location: "eastus" });
```

Minimal MCP call:

```ts
import { MCP_SERVER } from "@orchid/apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger";

const result = await MCP_SERVER.callTool("clusters_list", { subscriptionId: "<subscription id>" });
```

## Operations (11)

- `OperationsList` (`operations_list`) — `GET /providers/Microsoft.ServiceFabric/operations`: Lists all of the available Service Fabric resource provider API operations.
- `ClustersList` (`clusters_list`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters`: Gets the list of Service Fabric cluster resources created in the specified subscription.
- `ClusterVersionsList` (`cluster_versions_list`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions`: Gets the list of Service Fabric cluster code versions available for the specified location.
- `ClusterVersionsGet` (`cluster_versions_get`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}`: Gets information about a Service Fabric cluster code version available in the specified location.
- `ClusterVersionsListByEnvironment` (`cluster_versions_list_by_environment`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions`: Gets the list of Service Fabric cluster code versions available for the specified environment.
- `ClusterVersionsGetByEnvironment` (`cluster_versions_get_by_environment`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`: Gets information about a Service Fabric cluster code version available for the specified environment.
- `ClustersGet` (`clusters_get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Gets a Service Fabric cluster resource.
- `ClustersCreate` (`clusters_create`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Creates or updates a Service Fabric cluster resource.
- `ClustersDelete` (`clusters_delete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Deletes a Service Fabric cluster resource.
- `ClustersUpdate` (`clusters_update`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Updates the configuration of a Service Fabric cluster resource.
- `ClustersListByResourceGroup` (`clusters_list_by_resource_group`) — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters`: Gets the list of Service Fabric cluster resources created in the specified resource group.

## Things to watch

- Path parameters are required. An empty value throws `Missing required path parameter: <name>`; values are URL-encoded.
- Non-2xx responses throw `ApiError` with `status` and `body`. `429`, `502`, `503` and `504` are retried (twice by default), and `Retry-After` is honoured.
- The default timeout is 15 seconds per attempt. Pass `{ signal }` as the second argument to cancel a call.
- The `environment` parameter of the two environment operations accepts only `Windows` or `Linux`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-cluster-2018-02-01-swagger/`.
