---
name: apisguru-apis-twilio-com-twilio-studio-v2-1-55-0-openapi
description: Call the Twilio - Studio API (version 1.55.0, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliostudiov2-1.55.0-openapi. Use when a task mentions Twilio - Studio or operations such as ListFlow, CreateFlow, UpdateFlowValidate.
---

# Twilio - Studio

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Studio API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_studio_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_studio_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://studio.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (19)

- `ListFlow` — `GET /v2/Flows`: Retrieve a list of all Flows.
- `CreateFlow` — `POST /v2/Flows`: Create a Flow.
- `UpdateFlowValidate` — `POST /v2/Flows/Validate`: Validate flow JSON definition
- `ListExecution` — `GET /v2/Flows/{FlowSid}/Executions`: Retrieve a list of all Executions for the Flow.
- `CreateExecution` — `POST /v2/Flows/{FlowSid}/Executions`: Triggers a new Execution for the Flow
- `FetchExecutionContext` — `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context`: Retrieve the most recent context for an Execution.
- `ListExecutionStep` — `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps`: Retrieve a list of all Steps for an Execution.
- `FetchExecutionStep` — `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}`: Retrieve a Step.
- `FetchExecutionStepContext` — `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context`: Retrieve the context for an Execution Step.
- `FetchExecution` — `GET /v2/Flows/{FlowSid}/Executions/{Sid}`: Retrieve an Execution
- `UpdateExecution` — `POST /v2/Flows/{FlowSid}/Executions/{Sid}`: Update the status of an Execution to ended.
- `DeleteExecution` — `DELETE /v2/Flows/{FlowSid}/Executions/{Sid}`: Delete the Execution and all Steps relating to it.
- `FetchFlow` — `GET /v2/Flows/{Sid}`: Retrieve a specific Flow.
- `UpdateFlow` — `POST /v2/Flows/{Sid}`: Update a Flow.
- `DeleteFlow` — `DELETE /v2/Flows/{Sid}`: Delete a specific Flow.
- `ListFlowRevision` — `GET /v2/Flows/{Sid}/Revisions`: Retrieve a list of all Flows revisions.
- `FetchFlowRevision` — `GET /v2/Flows/{Sid}/Revisions/{Revision}`: Retrieve a specific Flow revision.
- `FetchTestUser` — `GET /v2/Flows/{Sid}/TestUsers`: Fetch flow test users
- `UpdateTestUser` — `POST /v2/Flows/{Sid}/TestUsers`: Update flow test users

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_studio_v2-1.55.0-openapi/`.
