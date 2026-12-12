---
name: apisguru-apis-windows-net-batch-batchservice-2016-07-01-3-9b722
description: Call the BatchService API (version 2016-07-01.3.1, 74 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger. Use when a task mentions BatchService or operations such as ApplicationList, ApplicationGet, CertificateList.
---

# BatchService

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the BatchService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the pools in my Batch account" or "Which compute nodes are in pool `pool1`?" — `Pool_List`, `ComputeNode_List`.
- "Create a job and add a task to it" — `Job_Add`, `Task_Add`, `Task_AddCollection`.
- "Disable (or enable) a job or job schedule" — `Job_Disable`, `Job_Enable`, `JobSchedule_Disable`, `JobSchedule_Enable`.
- "Read the stdout file of task `t1`" or "Delete a task file" — `File_GetFromTask`, `File_DeleteFromTask`, `File_ListFromTask`.
- "Resize pool `pool1`" or "Reboot node `n1`" — `Pool_Resize`, `ComputeNode_Reboot`, `ComputeNode_Reimage`.
- "Remove nodes from a pool or upgrade its operating system" — `Pool_RemoveNodes`, `Pool_UpgradeOS`.
- "Terminate a job, a task or a job schedule" — `Job_Terminate`, `Task_Terminate`, `JobSchedule_Terminate`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Each operation is also a method on `BatchClient`, named in camel case after its id (`Pool_List` becomes `poolList`, `File_GetFromTask` becomes `fileGetFromTask`).
2. MCP: the tools live in `packages/apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names are the lowercase operation ids (`pool_list`, `task_get`).
3. Base URL: `https://batch.core.windows.net`.
4. Authentication: none declared in the OpenAPI document. Azure Batch in practice expects a bearer token; pass it as `accessToken` and the client sends `Authorization: Bearer <token>`.

## Operations (25 of 74 shown)

- `ApplicationList` — `GET /applications`: Lists all of the applications available in the specified account.
- `ApplicationGet` — `GET /applications/{applicationId}`: Gets information about the specified application.
- `CertificateList` — `GET /certificates`: Lists all of the certificates that have been added to the specified account.
- `CertificateAdd` — `POST /certificates`: Adds a certificate to the specified account.
- `CertificateGet` — `GET /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})`: Gets information about the specified certificate.
- `CertificateDelete` — `DELETE /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})`: Deletes a certificate from the specified account.
- `CertificateCancelDeletion` — `POST /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete`: Cancels a failed deletion of a certificate from the specified account.
- `JobList` — `GET /jobs`: Lists all of the jobs in the specified account.
- `JobAdd` — `POST /jobs`: Adds a job to the specified account.
- `JobGet` — `GET /jobs/{jobId}`: Gets information about the specified job.
- `JobUpdate` — `PUT /jobs/{jobId}`: Updates the properties of the specified job.
- `JobDelete` — `DELETE /jobs/{jobId}`: Deletes a job.
- `JobPatch` — `PATCH /jobs/{jobId}`: Updates the properties of the specified job.
- `TaskAddCollection` — `POST /jobs/{jobId}/addtaskcollection`: Adds a collection of tasks to the specified job.
- `JobDisable` — `POST /jobs/{jobId}/disable`: Disables the specified job, preventing new tasks from running.
- `JobEnable` — `POST /jobs/{jobId}/enable`: Enables the specified job, allowing new tasks to run.
- `JobListPreparationAndReleaseTaskStatus` — `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus`: Lists the execution status of the Job Preparation and Job Release task for the specified job…
- `TaskList` — `GET /jobs/{jobId}/tasks`: Lists all of the tasks that are associated with the specified job.
- `TaskAdd` — `POST /jobs/{jobId}/tasks`: Adds a task to the specified job.
- `TaskGet` — `GET /jobs/{jobId}/tasks/{taskId}`: Gets information about the specified task.
- `TaskUpdate` — `PUT /jobs/{jobId}/tasks/{taskId}`: Updates the properties of the specified task.
- `TaskDelete` — `DELETE /jobs/{jobId}/tasks/{taskId}`: Deletes a task from the specified job.
- `FileListFromTask` — `GET /jobs/{jobId}/tasks/{taskId}/files`: Lists the files in a task's directory on its compute node.
- `FileGetFromTask` — `GET /jobs/{jobId}/tasks/{taskId}/files/{fileName}`: Returns the content of the specified task file.
- `FileDeleteFromTask` — `DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName}`: Deletes the specified task file from the compute node where the task ran.

## Verify

Run `bun test` inside `packages/apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger/`.
