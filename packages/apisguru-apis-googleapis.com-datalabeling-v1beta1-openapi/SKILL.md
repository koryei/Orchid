---
name: apisguru-apis-googleapis-com-datalabeling-v1beta1-openapi
description: Call the Data Labeling API API (version v1beta1, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datalabeling-v1beta1-openapi. Use when a task mentions Data Labeling API or operations such as datalabeling.projects.operations.get, datalabeling.projects.operations.delete, datalabeling.projects.evaluationJobs.patch.
---

# Data Labeling API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Data Labeling API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datalabeling-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datalabeling-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datalabeling.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 28 shown)

- `datalabeling.projects.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `datalabeling.projects.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `datalabeling.projects.evaluationJobs.patch` — `PATCH /v1beta1/{name}`: Updates an evaluation job.
- `datalabeling.projects.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datalabeling.projects.operations.cancel` — `GET /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datalabeling.projects.datasets.exportData` — `POST /v1beta1/{name}:exportData`: Exports data and annotations from dataset.
- `datalabeling.projects.datasets.importData` — `POST /v1beta1/{name}:importData`: Imports data into dataset based on source locations defined in request.
- `datalabeling.projects.evaluationJobs.pause` — `POST /v1beta1/{name}:pause`: Pauses an evaluation job.
- `datalabeling.projects.evaluationJobs.resume` — `POST /v1beta1/{name}:resume`: Resumes a paused evaluation job.
- `datalabeling.projects.datasets.annotatedDatasets.list` — `GET /v1beta1/{parent}/annotatedDatasets`: Lists annotated datasets for a dataset.
- `datalabeling.projects.annotationSpecSets.list` — `GET /v1beta1/{parent}/annotationSpecSets`: Lists annotation spec sets for a project.
- `datalabeling.projects.annotationSpecSets.create` — `POST /v1beta1/{parent}/annotationSpecSets`: Creates an annotation spec set by providing a set of labels.
- `datalabeling.projects.datasets.dataItems.list` — `GET /v1beta1/{parent}/dataItems`: Lists data items in a dataset.
- `datalabeling.projects.datasets.list` — `GET /v1beta1/{parent}/datasets`: Lists datasets under a project.
- `datalabeling.projects.datasets.create` — `POST /v1beta1/{parent}/datasets`: Creates dataset.
- `datalabeling.projects.evaluationJobs.list` — `GET /v1beta1/{parent}/evaluationJobs`: Lists all evaluation jobs within a project with possible filters.
- `datalabeling.projects.evaluationJobs.create` — `POST /v1beta1/{parent}/evaluationJobs`: Creates an evaluation job.
- `datalabeling.projects.evaluations.search` — `GET /v1beta1/{parent}/evaluations:search`: Searches evaluations within a project.
- `datalabeling.projects.datasets.evaluations.exampleComparisons.search` — `POST /v1beta1/{parent}/exampleComparisons:search`: Searches example comparisons from an evaluation.
- `datalabeling.projects.datasets.annotatedDatasets.examples.list` — `GET /v1beta1/{parent}/examples`: Lists examples in an annotated dataset.
- `datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.feedbackMessages.list` — `GET /v1beta1/{parent}/feedbackMessages`: List FeedbackMessages with pagination.
- `datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.feedbackMessages.create` — `POST /v1beta1/{parent}/feedbackMessages`: Create a FeedbackMessage object.
- `datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.list` — `GET /v1beta1/{parent}/feedbackThreads`: List FeedbackThreads with pagination.
- `datalabeling.projects.datasets.image.label` — `POST /v1beta1/{parent}/image:label`: Starts a labeling task for image.
- `datalabeling.projects.instructions.list` — `GET /v1beta1/{parent}/instructions`: Lists instructions for a project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datalabeling-v1beta1-openapi/`.
