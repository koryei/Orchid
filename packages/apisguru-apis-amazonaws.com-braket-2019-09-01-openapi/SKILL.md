---
name: apisguru-apis-amazonaws-com-braket-2019-09-01-openapi
description: Call the Braket API (version 2019-09-01, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-braket-2019-09-01-openapi. Use when a task mentions Braket or operations such as CancelJob, CancelQuantumTask, CreateJob.
---

# Braket

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Braket API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-braket-2019-09-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-braket-2019-09-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://braket.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CancelJob` — `PUT /job/{jobArn}/cancel`: Cancels an Amazon Braket job.
- `CancelQuantumTask` — `PUT /quantum-task/{quantumTaskArn}/cancel`: Cancels the specified task.
- `CreateJob` — `POST /job`: Creates an Amazon Braket job.
- `CreateQuantumTask` — `POST /quantum-task`: Creates a quantum task.
- `GetDevice` — `GET /device/{deviceArn}`: Retrieves the devices available in Amazon Braket.
- `GetJob` — `GET /job/{jobArn}`: Retrieves the specified Amazon Braket job.
- `GetQuantumTask` — `GET /quantum-task/{quantumTaskArn}`: Retrieves the specified quantum task.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Shows the tags associated with this resource.
- `TagResource` — `POST /tags/{resourceArn}`: Add a tag to the specified resource.
- `SearchDevices` — `POST /devices`: Searches for devices using the specified filters.
- `SearchJobs` — `POST /jobs`: Searches for Amazon Braket jobs that match the specified filter values.
- `SearchQuantumTasks` — `POST /quantum-tasks`: Searches for tasks that match the specified filter values.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Remove tags from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-braket-2019-09-01-openapi/`.
