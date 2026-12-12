---
name: apisguru-apis-googleapis-com-dataproc-v1-openapi
description: Call the Cloud Dataproc API API (version v1, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dataproc-v1-openapi. Use when a task mentions Cloud Dataproc API or operations such as dataproc.projects.regions.clusters.list, dataproc.projects.regions.clusters.create, dataproc.projects.regions.clusters.get.
---

# Cloud Dataproc API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Dataproc API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dataproc-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dataproc-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dataproc.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 41 shown)

- `dataproc.projects.regions.clusters.list` — `GET /v1/projects/{projectId}/regions/{region}/clusters`: Lists all regions/{region}/clusters in a project alphabetically.
- `dataproc.projects.regions.clusters.create` — `POST /v1/projects/{projectId}/regions/{region}/clusters`: Creates a cluster in a project.
- `dataproc.projects.regions.clusters.get` — `GET /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}`: Gets the resource representation for a cluster in a project.
- `dataproc.projects.regions.clusters.delete` — `DELETE /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}`: Deletes a cluster in a project.
- `dataproc.projects.regions.clusters.patch` — `PATCH /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}`: Updates a cluster in a project.
- `dataproc.projects.regions.clusters.diagnose` — `POST /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}:diagnose`: Gets cluster diagnostic information.
- `dataproc.projects.regions.clusters.repair` — `POST /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}:repair`: Repairs a cluster.
- `dataproc.projects.regions.clusters.start` — `POST /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}:start`: Starts a cluster in a project.
- `dataproc.projects.regions.clusters.stop` — `POST /v1/projects/{projectId}/regions/{region}/clusters/{clusterName}:stop`: Stops a cluster in a project.
- `dataproc.projects.regions.jobs.list` — `GET /v1/projects/{projectId}/regions/{region}/jobs`: Lists regions/{region}/jobs in a project.
- `dataproc.projects.regions.jobs.get` — `GET /v1/projects/{projectId}/regions/{region}/jobs/{jobId}`: Gets the resource representation for a job in a project.
- `dataproc.projects.regions.jobs.delete` — `DELETE /v1/projects/{projectId}/regions/{region}/jobs/{jobId}`: Deletes the job from the project.
- `dataproc.projects.regions.jobs.patch` — `PATCH /v1/projects/{projectId}/regions/{region}/jobs/{jobId}`: Updates a job in a project.
- `dataproc.projects.regions.jobs.cancel` — `POST /v1/projects/{projectId}/regions/{region}/jobs/{jobId}:cancel`: Starts a job cancellation request.
- `dataproc.projects.regions.jobs.submit` — `POST /v1/projects/{projectId}/regions/{region}/jobs:submit`: Submits a job to a cluster.
- `dataproc.projects.regions.jobs.submitAsOperation` — `POST /v1/projects/{projectId}/regions/{region}/jobs:submitAsOperation`: Submits job to a cluster.
- `dataproc.projects.regions.workflowTemplates.get` — `GET /v1/{name}`: Retrieves the latest workflow template.Can retrieve previously instantiated template by specifying…
- `dataproc.projects.regions.workflowTemplates.update` — `PUT /v1/{name}`: Updates (replaces) workflow template.
- `dataproc.projects.regions.workflowTemplates.delete` — `DELETE /v1/{name}`: Deletes a workflow template.
- `dataproc.projects.locations.sessionTemplates.patch` — `PATCH /v1/{name}`: Updates the session template synchronously.
- `dataproc.projects.regions.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `dataproc.projects.regions.workflowTemplates.instantiate` — `POST /v1/{name}:instantiate`: Instantiates a template and begins execution.The returned Operation can be used to track execution…
- `dataproc.projects.regions.clusters.nodeGroups.repair` — `POST /v1/{name}:repair`: Repair nodes in a node group.
- `dataproc.projects.regions.clusters.nodeGroups.resize` — `POST /v1/{name}:resize`: Resizes a node group in a cluster.
- `dataproc.projects.locations.sessions.terminate` — `POST /v1/{name}:terminate`: Terminates the interactive session.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dataproc-v1-openapi/`.
