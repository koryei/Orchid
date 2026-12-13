---
name: apisguru-apis-amazonaws-com-evidently-2021-02-01-openapi
description: Call the Amazon CloudWatch Evidently API (version 2021-02-01, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-evidently-2021-02-01-openapi. Use when a task mentions Amazon CloudWatch Evidently or operations such as BatchEvaluateFeature, ListExperiments, CreateExperiment.
---

# Amazon CloudWatch Evidently

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudWatch Evidently API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-evidently-2021-02-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-evidently-2021-02-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://evidently.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 38 shown)

- `BatchEvaluateFeature` — `POST /projects/{project}/evaluations`: This operation assigns feature variation to user sessions.
- `ListExperiments` — `GET /projects/{project}/experiments`: Returns configuration details about all the experiments in the specified project.
- `CreateExperiment` — `POST /projects/{project}/experiments`: Creates an Evidently experiment .
- `ListFeatures` — `GET /projects/{project}/features`: Returns configuration details about all the features in the specified project.
- `CreateFeature` — `POST /projects/{project}/features`: Creates an Evidently feature that you want to launch or test.
- `ListLaunches` — `GET /projects/{project}/launches`: Returns configuration details about all the launches in the specified project.
- `CreateLaunch` — `POST /projects/{project}/launches`: Creates a launch of a given feature.
- `ListProjects` — `GET /projects`: Returns configuration details about all the projects in the current Region in your account.
- `CreateProject` — `POST /projects`: Creates a project, which is the logical object in Evidently that can contain features, launches…
- `ListSegments` — `GET /segments`: Returns a list of audience segments that you have created in your account in this Region.
- `CreateSegment` — `POST /segments`: Use this operation to define a segment of your audience.
- `GetExperiment` — `GET /projects/{project}/experiments/{experiment}`: Returns the details about one experiment.
- `DeleteExperiment` — `DELETE /projects/{project}/experiments/{experiment}`: Deletes an Evidently experiment.
- `UpdateExperiment` — `PATCH /projects/{project}/experiments/{experiment}`: Updates an Evidently experiment.
- `GetFeature` — `GET /projects/{project}/features/{feature}`: Returns the details about one feature.
- `DeleteFeature` — `DELETE /projects/{project}/features/{feature}`: Deletes an Evidently feature.
- `UpdateFeature` — `PATCH /projects/{project}/features/{feature}`: Updates an existing feature.
- `GetLaunch` — `GET /projects/{project}/launches/{launch}`: Returns the details about one launch.
- `DeleteLaunch` — `DELETE /projects/{project}/launches/{launch}`: Deletes an Evidently launch.
- `UpdateLaunch` — `PATCH /projects/{project}/launches/{launch}`: Updates a launch of a given feature.
- `GetProject` — `GET /projects/{project}`: Returns the details about one launch.
- `DeleteProject` — `DELETE /projects/{project}`: Deletes an Evidently project.
- `UpdateProject` — `PATCH /projects/{project}`: Updates the description of an existing project.
- `GetSegment` — `GET /segments/{segment}`: Returns information about the specified segment.
- `DeleteSegment` — `DELETE /segments/{segment}`: Deletes a segment.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-evidently-2021-02-01-openapi/`.
