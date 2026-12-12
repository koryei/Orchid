---
name: apisguru-apis-amazonaws-com-batch-2016-08-10-openapi
description: Call the AWS Batch API (version 2016-08-10, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-batch-2016-08-10-openapi. Use when a task mentions AWS Batch or operations such as CancelJob, CreateComputeEnvironment, CreateJobQueue.
---

# AWS Batch

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Batch API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-batch-2016-08-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-batch-2016-08-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://batch.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (24)

- `CancelJob` — `POST /v1/canceljob`: Cancels a job in an Batch job queue.
- `CreateComputeEnvironment` — `POST /v1/createcomputeenvironment`: Creates an Batch compute environment.
- `CreateJobQueue` — `POST /v1/createjobqueue`: Creates an Batch job queue.
- `CreateSchedulingPolicy` — `POST /v1/createschedulingpolicy`: Creates an Batch scheduling policy.
- `DeleteComputeEnvironment` — `POST /v1/deletecomputeenvironment`: Deletes an Batch compute environment.
- `DeleteJobQueue` — `POST /v1/deletejobqueue`: Deletes the specified job queue.
- `DeleteSchedulingPolicy` — `POST /v1/deleteschedulingpolicy`: Deletes the specified scheduling policy.
- `DeregisterJobDefinition` — `POST /v1/deregisterjobdefinition`: Deregisters an Batch job definition.
- `DescribeComputeEnvironments` — `POST /v1/describecomputeenvironments`: Describes one or more of your compute environments.
- `DescribeJobDefinitions` — `POST /v1/describejobdefinitions`: Describes a list of job definitions.
- `DescribeJobQueues` — `POST /v1/describejobqueues`: Describes one or more of your job queues.
- `DescribeJobs` — `POST /v1/describejobs`: Describes a list of Batch jobs.
- `DescribeSchedulingPolicies` — `POST /v1/describeschedulingpolicies`: Describes one or more of your scheduling policies.
- `ListJobs` — `POST /v1/listjobs`: Returns a list of Batch jobs.
- `ListSchedulingPolicies` — `POST /v1/listschedulingpolicies`: Returns a list of Batch scheduling policies.
- `ListTagsForResource` — `GET /v1/tags/{resourceArn}`: Lists the tags for an Batch resource.
- `TagResource` — `POST /v1/tags/{resourceArn}`: Associates the specified tags to a resource with the specified resourceArn .
- `RegisterJobDefinition` — `POST /v1/registerjobdefinition`: Registers an Batch job definition.
- `SubmitJob` — `POST /v1/submitjob`: Submits an Batch job from a job definition.
- `TerminateJob` — `POST /v1/terminatejob`: Terminates a job in a job queue.
- `UntagResource` — `DELETE /v1/tags/{resourceArn}#tagKeys`: Deletes specified tags from an Batch resource.
- `UpdateComputeEnvironment` — `POST /v1/updatecomputeenvironment`: Updates an Batch compute environment.
- `UpdateJobQueue` — `POST /v1/updatejobqueue`: Updates a job queue.
- `UpdateSchedulingPolicy` — `POST /v1/updateschedulingpolicy`: Updates a scheduling policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-batch-2016-08-10-openapi/`.
