---
name: apisguru-apis-googleapis-com-dataflow-v1b3-openapi
description: Call the Dataflow API API (version v1b3, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dataflow-v1b3-openapi. Use when a task mentions Dataflow API or operations such as dataflow.projects.workerMessages, dataflow.projects.jobs.list, dataflow.projects.jobs.create.
---

# Dataflow API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dataflow API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dataflow-v1b3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dataflow-v1b3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dataflow.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 41 shown)

- `dataflow.projects.workerMessages` — `POST /v1b3/projects/{projectId}/WorkerMessages`: Send a workermessage to the service.
- `dataflow.projects.jobs.list` — `GET /v1b3/projects/{projectId}/jobs`: List the jobs of a project.
- `dataflow.projects.jobs.create` — `POST /v1b3/projects/{projectId}/jobs`: Creates a Cloud Dataflow job.
- `dataflow.projects.jobs.get` — `GET /v1b3/projects/{projectId}/jobs/{jobId}`: Gets the state of the specified Cloud Dataflow job.
- `dataflow.projects.jobs.update` — `PUT /v1b3/projects/{projectId}/jobs/{jobId}`: Updates the state of an existing Cloud Dataflow job.
- `dataflow.projects.jobs.debug.getConfig` — `POST /v1b3/projects/{projectId}/jobs/{jobId}/debug/getConfig`: Get encoded debug configuration for component.
- `dataflow.projects.jobs.debug.sendCapture` — `POST /v1b3/projects/{projectId}/jobs/{jobId}/debug/sendCapture`: Send encoded debug capture data for component.
- `dataflow.projects.jobs.messages.list` — `GET /v1b3/projects/{projectId}/jobs/{jobId}/messages`: Request the job status.
- `dataflow.projects.jobs.getMetrics` — `GET /v1b3/projects/{projectId}/jobs/{jobId}/metrics`: Request the job status.
- `dataflow.projects.jobs.workItems.lease` — `POST /v1b3/projects/{projectId}/jobs/{jobId}/workItems:lease`: Leases a dataflow WorkItem to run.
- `dataflow.projects.jobs.workItems.reportStatus` — `POST /v1b3/projects/{projectId}/jobs/{jobId}/workItems:reportStatus`: Reports the status of dataflow WorkItems leased by a worker.
- `dataflow.projects.jobs.snapshot` — `POST /v1b3/projects/{projectId}/jobs/{jobId}:snapshot`: Snapshot the state of a streaming job.
- `dataflow.projects.jobs.aggregated` — `GET /v1b3/projects/{projectId}/jobs:aggregated`: List the jobs of a project across all regions.
- `dataflow.projects.locations.workerMessages` — `POST /v1b3/projects/{projectId}/locations/{location}/WorkerMessages`: Send a workermessage to the service.
- `dataflow.projects.locations.flexTemplates.launch` — `POST /v1b3/projects/{projectId}/locations/{location}/flexTemplates:launch`: Launch a job with a FlexTemplate.
- `dataflow.projects.locations.jobs.list` — `GET /v1b3/projects/{projectId}/locations/{location}/jobs`: List the jobs of a project.
- `dataflow.projects.locations.jobs.create` — `POST /v1b3/projects/{projectId}/locations/{location}/jobs`: Creates a Cloud Dataflow job.
- `dataflow.projects.locations.jobs.get` — `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}`: Gets the state of the specified Cloud Dataflow job.
- `dataflow.projects.locations.jobs.update` — `PUT /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}`: Updates the state of an existing Cloud Dataflow job.
- `dataflow.projects.locations.jobs.debug.getConfig` — `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/getConfig`: Get encoded debug configuration for component.
- `dataflow.projects.locations.jobs.debug.sendCapture` — `POST /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/debug/sendCapture`: Send encoded debug capture data for component.
- `dataflow.projects.locations.jobs.getExecutionDetails` — `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/executionDetails`: Request detailed information about the execution status of the job.
- `dataflow.projects.locations.jobs.messages.list` — `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/messages`: Request the job status.
- `dataflow.projects.locations.jobs.getMetrics` — `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/metrics`: Request the job status.
- `dataflow.projects.locations.jobs.snapshots.list` — `GET /v1b3/projects/{projectId}/locations/{location}/jobs/{jobId}/snapshots`: Lists snapshots.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dataflow-v1b3-openapi/`.
