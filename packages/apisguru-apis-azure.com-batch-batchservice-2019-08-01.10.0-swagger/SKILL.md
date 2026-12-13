---
name: apisguru-apis-azure-com-batch-batchservice-2019-08-01-10-0-7886a
description: Call the Azure Batch data-plane API (BatchService, version 2019-08-01.10.0, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger. Use when a task mentions Azure Batch, or operations such as Job_List, Task_Add or Pool_Resize.
---

# BatchService

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure Batch API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete requests that should trigger it:

- "List the jobs in my Batch account" or "show me the task counts for job `my-job`" (`Job_List`, `Job_GetTaskCounts`).
- "Create a job, then add a task to it" (`Job_Add`, `Task_Add`, `Task_AddCollection`).
- "Disable or enable a job" / "terminate a job" (`Job_Disable`, `Job_Enable`, `Job_Terminate`).
- "Read the stdout file of a task" or "download a file from a compute node" (`File_GetFromTask`, `File_GetFromComputeNode`).
- "Resize a pool", "evaluate an autoscale formula", or "reboot a compute node" (`Pool_Resize`, `Pool_EvaluateAutoScale`, `ComputeNode_Reboot`).
- "Which virtual machine images does the account support?" (`Account_ListSupportedImages`).
- "Create a recurring job with a schedule" (`JobSchedule_Add`, `Job_ListFromJobSchedule`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are the operation ids in snake case, such as `job_list` or `task_add`.
3. Base URL: the client defaults to `https://batch.azure.com`. Point `baseUrl` at your account endpoint, for example `https://acct.region.batch.azure.com`.
4. Authentication: pass the value as `authorization` when you construct the client (for example an Azure AD bearer token). The API accepts Azure AD OAuth 2.0 or an API key.

```ts
import { BatchClient } from "./src/client";

const client = new BatchClient({ baseUrl: "https://acct.region.batch.azure.com", authorization: token });
const tasks = await client.taskList("my-job", { maxResults: 50 });
```

## Operations (25 of 76 shown)

- `ApplicationList` — `GET /applications`: Lists all of the applications available in the specified Account.
- `ApplicationGet` — `GET /applications/{applicationId}`: Gets information about the specified Application.
- `CertificateList` — `GET /certificates`: Lists all of the Certificates that have been added to the specified Account.
- `CertificateAdd` — `POST /certificates`: Adds a Certificate to the specified Account.
- `CertificateGet` — `GET /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})`: Gets information about the specified Certificate.
- `CertificateDelete` — `DELETE /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})`: Deletes a Certificate from the specified Account.
- `CertificateCancelDeletion` — `POST /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete`: Cancels a failed deletion of a Certificate from the specified Account.
- `JobList` — `GET /jobs`: Lists all of the Jobs in the specified Account.
- `JobAdd` — `POST /jobs`: Adds a Job to the specified Account.
- `JobGet` — `GET /jobs/{jobId}`: Gets information about the specified Job.
- `JobUpdate` — `PUT /jobs/{jobId}`: Updates the properties of the specified Job.
- `JobDelete` — `DELETE /jobs/{jobId}`: Deletes a Job.
- `JobPatch` — `PATCH /jobs/{jobId}`: Updates the properties of the specified Job.
- `TaskAddCollection` — `POST /jobs/{jobId}/addtaskcollection`: Adds a collection of Tasks to the specified Job.
- `JobDisable` — `POST /jobs/{jobId}/disable`: Disables the specified Job, preventing new Tasks from running.
- `JobEnable` — `POST /jobs/{jobId}/enable`: Enables the specified Job, allowing new Tasks to run.
- `JobListPreparationAndReleaseTaskStatus` — `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus`: Lists the execution status of the Job Preparation and Job Release Task for the specified Job.
- `JobGetTaskCounts` — `GET /jobs/{jobId}/taskcounts`: Gets the Task counts for the specified Job.
- `TaskList` — `GET /jobs/{jobId}/tasks`: Lists all of the Tasks that are associated with the specified Job.
- `TaskAdd` — `POST /jobs/{jobId}/tasks`: Adds a Task to the specified Job.
- `TaskGet` — `GET /jobs/{jobId}/tasks/{taskId}`: Gets information about the specified Task.
- `TaskUpdate` — `PUT /jobs/{jobId}/tasks/{taskId}`: Updates the properties of the specified Task.
- `TaskDelete` — `DELETE /jobs/{jobId}/tasks/{taskId}`: Deletes a Task from the specified Job.
- `FileListFromTask` — `GET /jobs/{jobId}/tasks/{taskId}/files`: Lists the files in a Task's directory on its Compute Node.
- `FileGetFromTask` — `GET /jobs/{jobId}/tasks/{taskId}/files/{filePath}`: Returns the content of the specified Task file.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger/`.
