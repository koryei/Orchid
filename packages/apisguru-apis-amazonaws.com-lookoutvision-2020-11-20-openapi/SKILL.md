---
name: apisguru-apis-amazonaws-com-lookoutvision-2020-11-20-openapi
description: Call the Amazon Lookout for Vision API (version 2020-11-20, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lookoutvision-2020-11-20-openapi. Use when a task mentions Amazon Lookout for Vision or operations such as CreateDataset, ListModels, CreateModel.
---

# Amazon Lookout for Vision

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lookout for Vision API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lookoutvision-2020-11-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lookoutvision-2020-11-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lookoutvision.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (22)

- `CreateDataset` — `POST /2020-11-20/projects/{projectName}/datasets`: Creates a new dataset in an Amazon Lookout for Vision project.
- `ListModels` — `GET /2020-11-20/projects/{projectName}/models`: Lists the versions of a model in an Amazon Lookout for Vision project.
- `CreateModel` — `POST /2020-11-20/projects/{projectName}/models`: Creates a new version of a model within an an Amazon Lookout for Vision project.
- `ListProjects` — `GET /2020-11-20/projects`: Lists the Amazon Lookout for Vision projects in your AWS account that are in the AWS Region in…
- `CreateProject` — `POST /2020-11-20/projects`: Creates an empty Amazon Lookout for Vision project.
- `DescribeDataset` — `GET /2020-11-20/projects/{projectName}/datasets/{datasetType}`: Describe an Amazon Lookout for Vision dataset.
- `DeleteDataset` — `DELETE /2020-11-20/projects/{projectName}/datasets/{datasetType}`: Deletes an existing Amazon Lookout for Vision dataset .
- `DescribeModel` — `GET /2020-11-20/projects/{projectName}/models/{modelVersion}`: Describes a version of an Amazon Lookout for Vision model.
- `DeleteModel` — `DELETE /2020-11-20/projects/{projectName}/models/{modelVersion}`: Deletes an Amazon Lookout for Vision model.
- `DescribeProject` — `GET /2020-11-20/projects/{projectName}`: Describes an Amazon Lookout for Vision project.
- `DeleteProject` — `DELETE /2020-11-20/projects/{projectName}`: Deletes an Amazon Lookout for Vision project.
- `DescribeModelPackagingJob` — `GET /2020-11-20/projects/{projectName}/modelpackagingjobs/{jobName}`: Describes an Amazon Lookout for Vision model packaging job.
- `DetectAnomalies` — `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/detect#Content-Type`: Detects anomalies in an image that you supply.
- `ListDatasetEntries` — `GET /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries`: Lists the JSON Lines within a dataset.
- `UpdateDatasetEntries` — `PATCH /2020-11-20/projects/{projectName}/datasets/{datasetType}/entries`: Adds or updates one or more JSON Line entries in a dataset.
- `ListModelPackagingJobs` — `GET /2020-11-20/projects/{projectName}/modelpackagingjobs`: Lists the model packaging jobs created for an Amazon Lookout for Vision project.
- `StartModelPackagingJob` — `POST /2020-11-20/projects/{projectName}/modelpackagingjobs`: Starts an Amazon Lookout for Vision model packaging job.
- `ListTagsForResource` — `GET /2020-11-20/tags/{resourceArn}`: Returns a list of tags attached to the specified Amazon Lookout for Vision model.
- `TagResource` — `POST /2020-11-20/tags/{resourceArn}`: Adds one or more key-value tags to an Amazon Lookout for Vision model.
- `StartModel` — `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/start`: Starts the running of the version of an Amazon Lookout for Vision model.
- `StopModel` — `POST /2020-11-20/projects/{projectName}/models/{modelVersion}/stop`: Stops the hosting of a running model.
- `UntagResource` — `DELETE /2020-11-20/tags/{resourceArn}#tagKeys`: Removes one or more tags from an Amazon Lookout for Vision model.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lookoutvision-2020-11-20-openapi/`.
