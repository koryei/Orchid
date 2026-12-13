---
name: apisguru-apis-azure-com-scheduler-2016-03-01-swagger
description: Call the SchedulerManagementClient API (version 2016-03-01, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-scheduler-2016-03-01-swagger. Use when a task mentions SchedulerManagementClient or operations such as JobCollectionsListBySubscription, JobCollectionsListByResourceGroup, JobCollectionsGet.
---

# SchedulerManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SchedulerManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-scheduler-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-scheduler-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `JobCollectionsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections`: Gets all job collections under specified subscription.
- `JobCollectionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections`: Gets all job collections under specified resource group.
- `JobCollectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}`: Gets a job collection.
- `JobCollectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}`: Provisions a new job collection or updates an existing job collection.
- `JobCollectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}`: Deletes a job collection.
- `JobCollectionsPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}`: Patches an existing job collection.
- `JobCollectionsDisable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/disable`: Disables all of the jobs in the job collection.
- `JobCollectionsEnable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/enable`: Enables all of the jobs in the job collection.
- `JobsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs`: Lists all jobs under the specified job collection.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}`: Gets a job.
- `JobsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}`: Provisions a new job or updates an existing job.
- `JobsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}`: Deletes a job.
- `JobsPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}`: Patches an existing job.
- `JobsListJobHistory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/history`: Lists job history.
- `JobsRun` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run`: Runs a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-scheduler-2016-03-01-swagger/`.
