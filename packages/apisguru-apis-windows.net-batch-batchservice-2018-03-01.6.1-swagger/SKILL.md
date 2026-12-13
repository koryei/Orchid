---
name: apisguru-apis-windows-net-batch-batchservice-2018-03-01-6-a13d0
description: Call the Azure Batch service API (version 2018-03-01.6.1, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-windows.net-batch-batchservice-2018-03-01.6.1-swagger. Use when a task mentions Azure Batch, pools, jobs, tasks, compute nodes or certificates.
---

# BatchService

<!-- orchid-docs: baseline -->

## When to use this

Use it when a task needs to talk to the Azure Batch service (the cloud service that runs jobs and tasks on pools of compute nodes) and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when the request sounds like one of these. Each one maps to a real operation in `src/client.ts`.

- "List the pools in my Batch account" or "what pools exist?" -> `poolList` (`pool_list`)
- "Create a pool", "resize the pool to 4 nodes", "turn on autoscaling for the pool" -> `poolAdd`, `poolResize`, `poolEnableAutoScale`
- "Delete the pool" or "does pool X still exist?" -> `poolDelete`, `poolExists`
- "List the compute nodes in the pool", "reboot that node", "get the RDP file for the node" -> `computeNodeList`, `computeNodeReboot`, `computeNodeGetRemoteDesktop`
- "Add a user to the node" or "upload the node's Batch logs" -> `computeNodeAddUser`, `computeNodeUploadBatchServiceLogs`
- "List the jobs", "create a job", "disable or enable the job", "terminate the job" -> `jobList`, `jobAdd`, `jobDisable`, `jobEnable`, `jobTerminate`
- "How many tasks are in the job?" or "show the preparation and release task status" -> `jobGetTaskCounts`, `jobListPreparationAndReleaseTaskStatus`
- "Add a task to the job", "add a batch of tasks", "terminate or reactivate the task" -> `taskAdd`, `taskAddCollection`, `taskTerminate`, `taskReactivate`
- "List the files a task wrote", "download a task file", "delete the file from the node" -> `fileListFromTask`, `fileGetFromTask`, `fileDeleteFromTask`
- "List the job schedules", "create or disable a job schedule", "which jobs came from this schedule?" -> `jobScheduleList`, `jobScheduleAdd`, `jobScheduleDisable`, `jobListFromJobSchedule`
- "Add or delete a certificate", "cancel a failed certificate deletion" -> `certificateAdd`, `certificateDelete`, `certificateCancelDeletion`
- "Which node agent SKUs are supported?" or "show lifetime statistics" -> `accountListNodeAgentSkus`, `jobGetAllLifetimeStatistics`, `poolGetAllLifetimeStatistics`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-windows.net-batch-batchservice-2018-03-01.6.1-swagger/src/client.ts`. Import `createClient` or `BatchServiceClient`, and read `SDK_ENDPOINTS` for every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-windows.net-batch-batchservice-2018-03-01.6.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `callTool(name, input, { client })` runs one.
3. Base URL: passed to the client as `baseUrl`, for example `https://myaccount.batch.core.windows.net` for an Azure Batch account.
4. Authentication: optional. `credential.key` sends HTTP Basic, `credential.bearerToken` sends a Bearer token. The specification itself declares no security scheme.

```ts
import { createClient } from "./src/index.js";

const client = createClient({
  baseUrl: "https://myaccount.batch.core.windows.net",
  credential: { key: process.env.AZURE_BATCH_KEY ?? "" },
});
const nodes = await client.computeNodeList("my-pool");
```

## Operations

All 77 operations are in `SDK_ENDPOINTS` and in `MCP_TOOLS`. A few, with their real SDK method and MCP tool names:

- `applicationList` / `application_list` - `GET /applications`: lists the applications available in the account.
- `jobList` / `job_list` - `GET /jobs`: lists the jobs in the account.
- `jobGet` / `job_get` - `GET /jobs/{jobId}`: gets one job.
- `taskList` / `task_list` - `GET /jobs/{jobId}/tasks`: lists the tasks of a job.
- `poolList` / `pool_list` - `GET /pools`: lists the pools in the account.
- `poolGet` / `pool_get` - `GET /pools/{poolId}`: gets one pool.
- `computeNodeList` / `compute_node_list` - `GET /pools/{poolId}/nodes`: lists the nodes of a pool.
- `fileGetFromTask` / `file_get_from_task` - `GET /jobs/{jobId}/tasks/{taskId}/files/{filePath}`: returns a task file's content.

## Verify

Run `bun test` inside `packages/apisguru-apis-windows.net-batch-batchservice-2018-03-01.6.1-swagger/`.
