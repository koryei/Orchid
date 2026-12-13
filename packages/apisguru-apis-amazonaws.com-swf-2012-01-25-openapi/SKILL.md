---
name: apisguru-apis-amazonaws-com-swf-2012-01-25-openapi
description: Call the Amazon Simple Workflow Service API (version 2012-01-25, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-swf-2012-01-25-openapi. Use when a task mentions Amazon Simple Workflow Service or operations such as CountClosedWorkflowExecutions, CountOpenWorkflowExecutions, CountPendingActivityTasks.
---

# Amazon Simple Workflow Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Simple Workflow Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-swf-2012-01-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-swf-2012-01-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://swf.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 37 shown)

- `CountClosedWorkflowExecutions` — `POST /#X-Amz-Target=SimpleWorkflowService.CountClosedWorkflowExecutions`: Returns the number of closed workflow executions within the given domain that meet the specified…
- `CountOpenWorkflowExecutions` — `POST /#X-Amz-Target=SimpleWorkflowService.CountOpenWorkflowExecutions`: Returns the number of open workflow executions within the given domain that meet the specified…
- `CountPendingActivityTasks` — `POST /#X-Amz-Target=SimpleWorkflowService.CountPendingActivityTasks`: Returns the estimated number of activity tasks in the specified task list.
- `CountPendingDecisionTasks` — `POST /#X-Amz-Target=SimpleWorkflowService.CountPendingDecisionTasks`: Returns the estimated number of decision tasks in the specified task list.
- `DeprecateActivityType` — `POST /#X-Amz-Target=SimpleWorkflowService.DeprecateActivityType`: Deprecates the specified activity type .
- `DeprecateDomain` — `POST /#X-Amz-Target=SimpleWorkflowService.DeprecateDomain`: Deprecates the specified domain.
- `DeprecateWorkflowType` — `POST /#X-Amz-Target=SimpleWorkflowService.DeprecateWorkflowType`: Deprecates the specified workflow type .
- `DescribeActivityType` — `POST /#X-Amz-Target=SimpleWorkflowService.DescribeActivityType`: Returns information about the specified activity type.
- `DescribeDomain` — `POST /#X-Amz-Target=SimpleWorkflowService.DescribeDomain`: Returns information about the specified domain, including description and status.
- `DescribeWorkflowExecution` — `POST /#X-Amz-Target=SimpleWorkflowService.DescribeWorkflowExecution`: Returns information about the specified workflow execution including its type and some statistics.
- `DescribeWorkflowType` — `POST /#X-Amz-Target=SimpleWorkflowService.DescribeWorkflowType`: Returns information about the specified workflow type .
- `GetWorkflowExecutionHistory` — `POST /#X-Amz-Target=SimpleWorkflowService.GetWorkflowExecutionHistory`: Returns the history of the specified workflow execution.
- `ListActivityTypes` — `POST /#X-Amz-Target=SimpleWorkflowService.ListActivityTypes`: Returns information about all activities registered in the specified domain that match the…
- `ListClosedWorkflowExecutions` — `POST /#X-Amz-Target=SimpleWorkflowService.ListClosedWorkflowExecutions`: Returns a list of closed workflow executions in the specified domain that meet the filtering…
- `ListDomains` — `POST /#X-Amz-Target=SimpleWorkflowService.ListDomains`: Returns the list of domains registered in the account.
- `ListOpenWorkflowExecutions` — `POST /#X-Amz-Target=SimpleWorkflowService.ListOpenWorkflowExecutions`: Returns a list of open workflow executions in the specified domain that meet the filtering criteria.
- `ListTagsForResource` — `POST /#X-Amz-Target=SimpleWorkflowService.ListTagsForResource`: List tags for a given domain.
- `ListWorkflowTypes` — `POST /#X-Amz-Target=SimpleWorkflowService.ListWorkflowTypes`: Returns information about workflow types in the specified domain.
- `PollForActivityTask` — `POST /#X-Amz-Target=SimpleWorkflowService.PollForActivityTask`: Used by workers to get an ActivityTask from the specified activity taskList .
- `PollForDecisionTask` — `POST /#X-Amz-Target=SimpleWorkflowService.PollForDecisionTask`: Used by deciders to get a DecisionTask from the specified decision taskList .
- `RecordActivityTaskHeartbeat` — `POST /#X-Amz-Target=SimpleWorkflowService.RecordActivityTaskHeartbeat`: Used by activity workers to report to the service that the ActivityTask represented by the…
- `RegisterActivityType` — `POST /#X-Amz-Target=SimpleWorkflowService.RegisterActivityType`: Registers a new activity type along with its configuration settings in the specified domain.
- `RegisterDomain` — `POST /#X-Amz-Target=SimpleWorkflowService.RegisterDomain`: Registers a new domain.
- `RegisterWorkflowType` — `POST /#X-Amz-Target=SimpleWorkflowService.RegisterWorkflowType`: Registers a new workflow type and its configuration settings in the specified domain.
- `RequestCancelWorkflowExecution` — `POST /#X-Amz-Target=SimpleWorkflowService.RequestCancelWorkflowExecution`: Records a WorkflowExecutionCancelRequested event in the currently running workflow execution…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-swf-2012-01-25-openapi/`.
