---
name: apisguru-apis-azure-com-batchai-batchai-2017-09-01-preview-fd2ed
description: Call the BatchAI API (version 2017-09-01-preview, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger. Use when a task mentions BatchAI or operations such as OperationsList, ClustersList, FileServersList.
---

# BatchAI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BatchAI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (21)

- `OperationsList` — `GET /providers/Microsoft.BatchAI/operations`: Lists available operations for the Microsoft.BatchAI provider.
- `ClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters`: Gets information about the Clusters associated with the subscription.
- `FileServersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers`: To list all the file servers available under the given subscription (and across all resource…
- `JobsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs`: Gets information about the jobs associated with the subscription.
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters`: Gets information about the Clusters associated within the specified resource group.
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}`: Gets information about the specified Cluster.
- `ClustersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}`: Adds a cluster.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}`: Deletes a Cluster.
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}`: Update the properties of a given cluster.
- `ClustersListRemoteLoginInformation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}/listRemoteLoginInformation`: Get the IP address, port of all the compute nodes in the cluster.
- `FileServersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers`: Gets a formatted list of file servers and their properties associated within the specified…
- `FileServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}`: Gets information about the specified Cluster.
- `FileServersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}`: Creates a file server.
- `FileServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}`: Delete a file Server.
- `JobsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs`: Gets information about the Batch AI jobs associated within the specified resource group.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}`: Gets information about the specified Batch AI job.
- `JobsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}`: Adds a Job that gets executed on a cluster.
- `JobsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}`: Deletes the specified Batch AI job.
- `JobsListOutputFiles` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listOutputFiles`: List all files inside the given output directory (Only if the output directory is on Azure File…
- `JobsListRemoteLoginInformation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listRemoteLoginInformation`: Gets the IP address and port information of all the compute nodes which are used for job execution.
- `JobsTerminate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/terminate`: Terminates a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger/`.
