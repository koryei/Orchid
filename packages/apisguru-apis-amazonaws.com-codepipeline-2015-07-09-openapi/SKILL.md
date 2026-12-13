---
name: apisguru-apis-amazonaws-com-codepipeline-2015-07-09-openapi
description: Call the AWS CodePipeline API (version 2015-07-09, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codepipeline-2015-07-09-openapi. Use when a task mentions AWS CodePipeline or operations such as AcknowledgeJob, AcknowledgeThirdPartyJob, CreateCustomActionType.
---

# AWS CodePipeline

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodePipeline API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codepipeline-2015-07-09-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codepipeline-2015-07-09-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codepipeline.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 39 shown)

- `AcknowledgeJob` — `POST /#X-Amz-Target=CodePipeline_20150709.AcknowledgeJob`: Returns information about a specified job and whether that job has been received by the job worker.
- `AcknowledgeThirdPartyJob` — `POST /#X-Amz-Target=CodePipeline_20150709.AcknowledgeThirdPartyJob`: Confirms a job worker has received the specified job.
- `CreateCustomActionType` — `POST /#X-Amz-Target=CodePipeline_20150709.CreateCustomActionType`: Creates a new custom action that can be used in all pipelines associated with the Amazon Web…
- `CreatePipeline` — `POST /#X-Amz-Target=CodePipeline_20150709.CreatePipeline`: Creates a pipeline.
- `DeleteCustomActionType` — `POST /#X-Amz-Target=CodePipeline_20150709.DeleteCustomActionType`: Marks a custom action as deleted.
- `DeletePipeline` — `POST /#X-Amz-Target=CodePipeline_20150709.DeletePipeline`: Deletes the specified pipeline.
- `DeleteWebhook` — `POST /#X-Amz-Target=CodePipeline_20150709.DeleteWebhook`: Deletes a previously created webhook by name.
- `DeregisterWebhookWithThirdParty` — `POST /#X-Amz-Target=CodePipeline_20150709.DeregisterWebhookWithThirdParty`: Removes the connection between the webhook that was created by CodePipeline and the external tool…
- `DisableStageTransition` — `POST /#X-Amz-Target=CodePipeline_20150709.DisableStageTransition`: Prevents artifacts in a pipeline from transitioning to the next stage in the pipeline.
- `EnableStageTransition` — `POST /#X-Amz-Target=CodePipeline_20150709.EnableStageTransition`: Enables artifacts in a pipeline to transition to a stage in a pipeline.
- `GetActionType` — `POST /#X-Amz-Target=CodePipeline_20150709.GetActionType`: Returns information about an action type created for an external provider, where the action is to…
- `GetJobDetails` — `POST /#X-Amz-Target=CodePipeline_20150709.GetJobDetails`: Returns information about a job.
- `GetPipeline` — `POST /#X-Amz-Target=CodePipeline_20150709.GetPipeline`: Returns the metadata, structure, stages, and actions of a pipeline.
- `GetPipelineExecution` — `POST /#X-Amz-Target=CodePipeline_20150709.GetPipelineExecution`: Returns information about an execution of a pipeline, including details about artifacts, the…
- `GetPipelineState` — `POST /#X-Amz-Target=CodePipeline_20150709.GetPipelineState`: Returns information about the state of a pipeline, including the stages and actions.
- `GetThirdPartyJobDetails` — `POST /#X-Amz-Target=CodePipeline_20150709.GetThirdPartyJobDetails`: Requests the details of a job for a third party action.
- `ListActionExecutions` — `POST /#X-Amz-Target=CodePipeline_20150709.ListActionExecutions`: Lists the action executions that have occurred in a pipeline.
- `ListActionTypes` — `POST /#X-Amz-Target=CodePipeline_20150709.ListActionTypes`: Gets a summary of all CodePipeline action types associated with your account.
- `ListPipelineExecutions` — `POST /#X-Amz-Target=CodePipeline_20150709.ListPipelineExecutions`: Gets a summary of the most recent executions for a pipeline.
- `ListPipelines` — `POST /#X-Amz-Target=CodePipeline_20150709.ListPipelines`: Gets a summary of all of the pipelines associated with your account.
- `ListTagsForResource` — `POST /#X-Amz-Target=CodePipeline_20150709.ListTagsForResource`: Gets the set of key-value pairs (metadata) that are used to manage the resource.
- `ListWebhooks` — `POST /#X-Amz-Target=CodePipeline_20150709.ListWebhooks`: Gets a listing of all the webhooks in this Amazon Web Services Region for this account.
- `PollForJobs` — `POST /#X-Amz-Target=CodePipeline_20150709.PollForJobs`: Returns information about any jobs for CodePipeline to act on.
- `PollForThirdPartyJobs` — `POST /#X-Amz-Target=CodePipeline_20150709.PollForThirdPartyJobs`: Determines whether there are any third party jobs for a job worker to act on.
- `PutActionRevision` — `POST /#X-Amz-Target=CodePipeline_20150709.PutActionRevision`: Provides information to CodePipeline about new revisions to a source.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codepipeline-2015-07-09-openapi/`.
