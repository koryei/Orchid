---
name: apisguru-apis-amazonaws-com-states-2016-11-23-openapi
description: Call the AWS Step Functions API (version 2016-11-23, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-states-2016-11-23-openapi. Use when a task mentions AWS Step Functions or operations such as CreateActivity, CreateStateMachine, CreateStateMachineAlias.
---

# AWS Step Functions

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Step Functions API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-states-2016-11-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-states-2016-11-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://states.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `CreateActivity` — `POST /#X-Amz-Target=AWSStepFunctions.CreateActivity`: Creates an activity.
- `CreateStateMachine` — `POST /#X-Amz-Target=AWSStepFunctions.CreateStateMachine`: Creates a state machine.
- `CreateStateMachineAlias` — `POST /#X-Amz-Target=AWSStepFunctions.CreateStateMachineAlias`: Creates an alias for a state machine that points to one or two versions of the same state machine.
- `DeleteActivity` — `POST /#X-Amz-Target=AWSStepFunctions.DeleteActivity`: Deletes an activity.
- `DeleteStateMachine` — `POST /#X-Amz-Target=AWSStepFunctions.DeleteStateMachine`: Deletes a state machine.
- `DeleteStateMachineAlias` — `POST /#X-Amz-Target=AWSStepFunctions.DeleteStateMachineAlias`: Deletes a state machine alias .
- `DeleteStateMachineVersion` — `POST /#X-Amz-Target=AWSStepFunctions.DeleteStateMachineVersion`: Deletes a state machine version .
- `DescribeActivity` — `POST /#X-Amz-Target=AWSStepFunctions.DescribeActivity`: Describes an activity.
- `DescribeExecution` — `POST /#X-Amz-Target=AWSStepFunctions.DescribeExecution`: Provides information about a state machine execution, such as the state machine associated with…
- `DescribeMapRun` — `POST /#X-Amz-Target=AWSStepFunctions.DescribeMapRun`: Provides information about a Map Run's configuration, progress, and results.
- `DescribeStateMachine` — `POST /#X-Amz-Target=AWSStepFunctions.DescribeStateMachine`: Provides information about a state machine's definition, its IAM role Amazon Resource Name (ARN)…
- `DescribeStateMachineAlias` — `POST /#X-Amz-Target=AWSStepFunctions.DescribeStateMachineAlias`: Returns details about a state machine alias .
- `DescribeStateMachineForExecution` — `POST /#X-Amz-Target=AWSStepFunctions.DescribeStateMachineForExecution`: Provides information about a state machine's definition, its execution role ARN, and configuration.
- `GetActivityTask` — `POST /#X-Amz-Target=AWSStepFunctions.GetActivityTask`: Used by workers to retrieve a task (with the specified activity ARN) which has been scheduled for…
- `GetExecutionHistory` — `POST /#X-Amz-Target=AWSStepFunctions.GetExecutionHistory`: Returns the history of the specified execution as a list of events.
- `ListActivities` — `POST /#X-Amz-Target=AWSStepFunctions.ListActivities`: Lists the existing activities.
- `ListExecutions` — `POST /#X-Amz-Target=AWSStepFunctions.ListExecutions`: Lists all executions of a state machine or a Map Run.
- `ListMapRuns` — `POST /#X-Amz-Target=AWSStepFunctions.ListMapRuns`: Lists all Map Runs that were started by a given state machine execution.
- `ListStateMachineAliases` — `POST /#X-Amz-Target=AWSStepFunctions.ListStateMachineAliases`: Lists aliases for a specified state machine ARN.
- `ListStateMachineVersions` — `POST /#X-Amz-Target=AWSStepFunctions.ListStateMachineVersions`: Lists versions for the specified state machine Amazon Resource Name (ARN).
- `ListStateMachines` — `POST /#X-Amz-Target=AWSStepFunctions.ListStateMachines`: Lists the existing state machines.
- `ListTagsForResource` — `POST /#X-Amz-Target=AWSStepFunctions.ListTagsForResource`: List tags for a given resource.
- `PublishStateMachineVersion` — `POST /#X-Amz-Target=AWSStepFunctions.PublishStateMachineVersion`: Creates a version from the current revision of a state machine.
- `SendTaskFailure` — `POST /#X-Amz-Target=AWSStepFunctions.SendTaskFailure`: Used by activity workers and task states using the callback pattern to report that the task…
- `SendTaskHeartbeat` — `POST /#X-Amz-Target=AWSStepFunctions.SendTaskHeartbeat`: Used by activity workers and task states using the callback pattern to report to Step Functions…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-states-2016-11-23-openapi/`.
