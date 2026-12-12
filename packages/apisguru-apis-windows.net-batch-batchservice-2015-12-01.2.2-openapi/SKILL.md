---
name: apisguru-apis-windows-net-batch-batchservice-2015-12-01-2-e02bc
description: Call the BatchService API (version 2015-12-01.2.2, 70 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-windows.net-batch-batchservice-2015-12-01.2.2-openapi. Use when a task mentions BatchService or operations such as ApplicationList, ApplicationGet, CertificateList.
---

# BatchService

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BatchService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-windows.net-batch-batchservice-2015-12-01.2.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-windows.net-batch-batchservice-2015-12-01.2.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://batch.core.windows.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 70 shown)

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
- `JobUpdate` — `PUT /jobs/{jobId}`: Updates the properties of a job.
- `JobDelete` — `DELETE /jobs/{jobId}`: Deletes a job.
- `JobPatch` — `PATCH /jobs/{jobId}`: Updates the properties of a job.
- `JobDisable` — `POST /jobs/{jobId}/disable`: Disables the specified job, preventing new tasks from running.
- `JobEnable` — `POST /jobs/{jobId}/enable`: Enables the specified job, allowing new tasks to run.
- `JobListPreparationAndReleaseTaskStatus` — `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus`: Lists the execution status of the Job Preparation and Job Release task for the specified job…
- `TaskList` — `GET /jobs/{jobId}/tasks`: Lists all of the tasks that are associated with the specified job.
- `TaskAdd` — `POST /jobs/{jobId}/tasks`: Adds a task to the specified job.
- `TaskGet` — `GET /jobs/{jobId}/tasks/{taskId}`: Gets information about the specified task.
- `TaskUpdate` — `PUT /jobs/{jobId}/tasks/{taskId}`: Updates the properties of the specified task.
- `TaskDelete` — `DELETE /jobs/{jobId}/tasks/{taskId}`: Deletes a task from the specified job.
- `FileListFromTask` — `GET /jobs/{jobId}/tasks/{taskId}/files`: Lists the files in a task's directory on its compute node.
- `FileGetFromTask` — `GET /jobs/{jobId}/tasks/{taskId}/files/{fileName}`: Gets the content of the specified task file.
- `FileDeleteFromTask` — `DELETE /jobs/{jobId}/tasks/{taskId}/files/{fileName}`: Deletes the specified task file from the compute node where the task ran.
- `FileGetNodeFilePropertiesFromTask` — `HEAD /jobs/{jobId}/tasks/{taskId}/files/{fileName}`: Gets the properties of the specified task file.

## Verify

Run `bun test` inside `packages/apisguru-apis-windows.net-batch-batchservice-2015-12-01.2.2-openapi/`.
