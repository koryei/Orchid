---
name: apisguru-apis-googleapis-com-toolresults-v1beta3-openapi
description: Call the Cloud Tool Results API API (version v1beta3, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-toolresults-v1beta3-openapi. Use when a task mentions Cloud Tool Results API or operations such as toolresults.projects.histories.list, toolresults.projects.histories.create, toolresults.projects.histories.get.
---

# Cloud Tool Results API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Tool Results API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-toolresults-v1beta3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-toolresults-v1beta3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://toolresults.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 29 shown)

- `toolresults.projects.histories.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories`: Lists Histories for a given Project.
- `toolresults.projects.histories.create` — `POST /toolresults/v1beta3/projects/{projectId}/histories`: Creates a History.
- `toolresults.projects.histories.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}`: Gets a History.
- `toolresults.projects.histories.executions.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions`: Lists Executions for a given History.
- `toolresults.projects.histories.executions.create` — `POST /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions`: Creates an Execution.
- `toolresults.projects.histories.executions.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}`: Gets an Execution.
- `toolresults.projects.histories.executions.patch` — `PATCH /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}`: Updates an existing Execution with the supplied partial entity.
- `toolresults.projects.histories.executions.clusters.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/clusters`: Lists Screenshot Clusters Returns the list of screenshot clusters corresponding to an execution.
- `toolresults.projects.histories.executions.clusters.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/clusters/{clusterId}`: Retrieves a single screenshot cluster by its ID
- `toolresults.projects.histories.executions.environments.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/environments`: Lists Environments for a given Execution.
- `toolresults.projects.histories.executions.environments.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/environments/{environmentId}`: Gets an Environment.
- `toolresults.projects.histories.executions.steps.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps`: Lists Steps for a given Execution.
- `toolresults.projects.histories.executions.steps.create` — `POST /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps`: Creates a Step.
- `toolresults.projects.histories.executions.steps.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}`: Gets a Step.
- `toolresults.projects.histories.executions.steps.patch` — `PATCH /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}`: Updates an existing Step with the supplied partial entity.
- `toolresults.projects.histories.executions.steps.getPerfMetricsSummary` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfMetricsSummary`: Retrieves a PerfMetricsSummary.
- `toolresults.projects.histories.executions.steps.perfMetricsSummary.create` — `POST /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfMetricsSummary`: Creates a PerfMetricsSummary resource.
- `toolresults.projects.histories.executions.steps.perfSampleSeries.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfSampleSeries`: Lists PerfSampleSeries for a given Step.
- `toolresults.projects.histories.executions.steps.perfSampleSeries.create` — `POST /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfSampleSeries`: Creates a PerfSampleSeries.
- `toolresults.projects.histories.executions.steps.perfSampleSeries.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfSampleSeries/{sampleSeriesId}`: Gets a PerfSampleSeries.
- `toolresults.projects.histories.executions.steps.perfSampleSeries.samples.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfSampleSeries/{sampleSeriesId}/samples`: Lists the Performance Samples of a given Sample Series - The list results are sorted by timestamps…
- `toolresults.projects.histories.executions.steps.perfSampleSeries.samples.batchCreate` — `POST /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/perfSampleSeries/{sampleSeriesId}/samples:batchCreate`: Creates a batch of PerfSamples - a client can submit multiple batches of Perf Samples through…
- `toolresults.projects.histories.executions.steps.testCases.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/testCases`: Lists Test Cases attached to a Step.
- `toolresults.projects.histories.executions.steps.testCases.get` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/testCases/{testCaseId}`: Gets details of a Test Case for a Step.
- `toolresults.projects.histories.executions.steps.thumbnails.list` — `GET /toolresults/v1beta3/projects/{projectId}/histories/{historyId}/executions/{executionId}/steps/{stepId}/thumbnails`: Lists thumbnails of images attached to a step.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-toolresults-v1beta3-openapi/`.
