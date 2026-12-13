---
name: apisguru-apis-amazonaws-com-datapipeline-2012-10-29-openapi
description: Call the AWS Data Pipeline API (version 2012-10-29, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-datapipeline-2012-10-29-openapi. Use when a task mentions AWS Data Pipeline or operations such as ActivatePipeline, AddTags, CreatePipeline.
---

# AWS Data Pipeline

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Data Pipeline API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-datapipeline-2012-10-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-datapipeline-2012-10-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://datapipeline.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `ActivatePipeline` — `POST /#X-Amz-Target=DataPipeline.ActivatePipeline`: Validates the specified pipeline and starts processing pipeline tasks.
- `AddTags` — `POST /#X-Amz-Target=DataPipeline.AddTags`: Adds or modifies tags for the specified pipeline.
- `CreatePipeline` — `POST /#X-Amz-Target=DataPipeline.CreatePipeline`: Creates a new, empty pipeline.
- `DeactivatePipeline` — `POST /#X-Amz-Target=DataPipeline.DeactivatePipeline`: Deactivates the specified running pipeline.
- `DeletePipeline` — `POST /#X-Amz-Target=DataPipeline.DeletePipeline`: Deletes a pipeline, its pipeline definition, and its run history.
- `DescribeObjects` — `POST /#X-Amz-Target=DataPipeline.DescribeObjects`: Gets the object definitions for a set of objects associated with the pipeline.
- `DescribePipelines` — `POST /#X-Amz-Target=DataPipeline.DescribePipelines`: Retrieves metadata about one or more pipelines.
- `EvaluateExpression` — `POST /#X-Amz-Target=DataPipeline.EvaluateExpression`: Task runners call EvaluateExpression to evaluate a string in the context of the specified object.
- `GetPipelineDefinition` — `POST /#X-Amz-Target=DataPipeline.GetPipelineDefinition`: Gets the definition of the specified pipeline.
- `ListPipelines` — `POST /#X-Amz-Target=DataPipeline.ListPipelines`: Lists the pipeline identifiers for all active pipelines that you have permission to access.
- `PollForTask` — `POST /#X-Amz-Target=DataPipeline.PollForTask`: Task runners call PollForTask to receive a task to perform from AWS Data Pipeline.
- `PutPipelineDefinition` — `POST /#X-Amz-Target=DataPipeline.PutPipelineDefinition`: Adds tasks, schedules, and preconditions to the specified pipeline.
- `QueryObjects` — `POST /#X-Amz-Target=DataPipeline.QueryObjects`: Queries the specified pipeline for the names of objects that match the specified set of conditions.
- `RemoveTags` — `POST /#X-Amz-Target=DataPipeline.RemoveTags`: Removes existing tags from the specified pipeline.
- `ReportTaskProgress` — `POST /#X-Amz-Target=DataPipeline.ReportTaskProgress`: Task runners call ReportTaskProgress when assigned a task to acknowledge that it has the task.
- `ReportTaskRunnerHeartbeat` — `POST /#X-Amz-Target=DataPipeline.ReportTaskRunnerHeartbeat`: Task runners call ReportTaskRunnerHeartbeat every 15 minutes to indicate that they are operational.
- `SetStatus` — `POST /#X-Amz-Target=DataPipeline.SetStatus`: Requests that the status of the specified physical or logical pipeline objects be updated in the…
- `SetTaskStatus` — `POST /#X-Amz-Target=DataPipeline.SetTaskStatus`: Task runners call SetTaskStatus to notify AWS Data Pipeline that a task is completed and provide…
- `ValidatePipelineDefinition` — `POST /#X-Amz-Target=DataPipeline.ValidatePipelineDefinition`: Validates the specified pipeline definition to ensure that it is well formed and can be run…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-datapipeline-2012-10-29-openapi/`.
