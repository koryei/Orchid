---
name: apisguru-apis-amazonaws-com-elastictranscoder-2012-09-25-openapi
description: Call the Amazon Elastic Transcoder API (version 2012-09-25, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elastictranscoder-2012-09-25-openapi. Use when a task mentions Amazon Elastic Transcoder or operations such as ReadJob, CancelJob, CreateJob.
---

# Amazon Elastic Transcoder

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic Transcoder API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elastictranscoder-2012-09-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elastictranscoder-2012-09-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elastictranscoder.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (17)

- `ReadJob` — `GET /2012-09-25/jobs/{Id}`: The ReadJob operation returns detailed information about a job.
- `CancelJob` — `DELETE /2012-09-25/jobs/{Id}`: The CancelJob operation cancels an unfinished job.
- `CreateJob` — `POST /2012-09-25/jobs`: When you create a job, Elastic Transcoder returns JSON data that includes the values that you…
- `ListPipelines` — `GET /2012-09-25/pipelines`: The ListPipelines operation gets a list of the pipelines associated with the current AWS account.
- `CreatePipeline` — `POST /2012-09-25/pipelines`: The CreatePipeline operation creates a pipeline with settings that you specify.
- `ListPresets` — `GET /2012-09-25/presets`: The ListPresets operation gets a list of the default presets included with Elastic Transcoder and…
- `CreatePreset` — `POST /2012-09-25/presets`: The CreatePreset operation creates a preset with settings that you specify.
- `ReadPipeline` — `GET /2012-09-25/pipelines/{Id}`: The ReadPipeline operation gets detailed information about a pipeline.
- `UpdatePipeline` — `PUT /2012-09-25/pipelines/{Id}`: Use the UpdatePipeline operation to update settings for a pipeline.
- `DeletePipeline` — `DELETE /2012-09-25/pipelines/{Id}`: The DeletePipeline operation removes a pipeline.
- `ReadPreset` — `GET /2012-09-25/presets/{Id}`: The ReadPreset operation gets detailed information about a preset.
- `DeletePreset` — `DELETE /2012-09-25/presets/{Id}`: The DeletePreset operation removes a preset that you've added in an AWS region.
- `ListJobsByPipeline` — `GET /2012-09-25/jobsByPipeline/{PipelineId}`: The ListJobsByPipeline operation gets a list of the jobs currently in a pipeline.
- `ListJobsByStatus` — `GET /2012-09-25/jobsByStatus/{Status}`: The ListJobsByStatus operation gets a list of jobs that have a specified status.
- `TestRole` — `POST /2012-09-25/roleTests`: The TestRole operation tests the IAM role used to create the pipeline.
- `UpdatePipelineNotifications` — `POST /2012-09-25/pipelines/{Id}/notifications`: With the UpdatePipelineNotifications operation, you can update Amazon Simple Notification Service…
- `UpdatePipelineStatus` — `POST /2012-09-25/pipelines/{Id}/status`: The UpdatePipelineStatus operation pauses or reactivates a pipeline, so that the pipeline stops or…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elastictranscoder-2012-09-25-openapi/`.
