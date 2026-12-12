---
name: apisguru-apis-azure-com-batchai-batchai-2018-05-01-swagger
description: Call the BatchAI API (version 2018-05-01, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger. Use when a task mentions BatchAI or operations such as OperationsList, UsagesList, WorkspacesList.
---

# BatchAI

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BatchAI API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 29 shown)

- `OperationsList` — `GET /providers/Microsoft.BatchAI/operations`: Lists available operations for the Microsoft.BatchAI provider.
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages`: Gets the current usage information as well as limits for Batch AI resources for given subscription.
- `WorkspacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/workspaces`: Gets a list of Workspaces associated with the given subscription.
- `WorkspacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces`: Gets a list of Workspaces within the specified resource group.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}`: Gets information about a Workspace.
- `WorkspacesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}`: Creates a Workspace.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}`: Deletes a Workspace.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}`: Updates properties of a Workspace.
- `ClustersListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/clusters`: Gets information about Clusters associated with the given Workspace.
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/clusters/{clusterName}`: Gets information about a Cluster.
- `ClustersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/clusters/{clusterName}`: Creates a Cluster in the given Workspace.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/clusters/{clusterName}`: Deletes a Cluster.
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/clusters/{clusterName}`: Updates properties of a Cluster.
- `ClustersListRemoteLoginInformation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/clusters/{clusterName}/listRemoteLoginInformation`: Get the IP address, port of all the compute nodes in the Cluster.
- `ExperimentsListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments`: Gets a list of Experiments within the specified Workspace.
- `ExperimentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}`: Gets information about an Experiment.
- `ExperimentsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}`: Creates an Experiment.
- `ExperimentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}`: Deletes an Experiment.
- `JobsListByExperiment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs`: Gets a list of Jobs within the specified Experiment.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs/{jobName}`: Gets information about a Job.
- `JobsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs/{jobName}`: Creates a Job in the given Experiment.
- `JobsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs/{jobName}`: Deletes a Job.
- `JobsListOutputFiles` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs/{jobName}/listOutputFiles`: List all directories and files inside the given directory of the Job's output directory (if the…
- `JobsListRemoteLoginInformation` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs/{jobName}/listRemoteLoginInformation`: Gets a list of currently existing nodes which were used for the Job execution.
- `JobsTerminate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces/{workspaceName}/experiments/{experimentName}/jobs/{jobName}/terminate`: Terminates a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger/`.
