---
name: apisguru-apis-twilio-com-twilio-studio-v1-1-55-0-openapi
description: Call the Twilio - Studio API (version 1.55.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliostudiov1-1.55.0-openapi. Use when a task mentions Twilio - Studio or operations such as ListFlow, ListEngagement, CreateEngagement.
---

# Twilio - Studio

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Studio API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_studio_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_studio_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://studio.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (20)

- `ListFlow` — `GET /v1/Flows`: Retrieve a list of all Flows.
- `ListEngagement` — `GET /v1/Flows/{FlowSid}/Engagements`: Retrieve a list of all Engagements for the Flow.
- `CreateEngagement` — `POST /v1/Flows/{FlowSid}/Engagements`: Triggers a new Engagement for the Flow
- `FetchEngagementContext` — `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Context`: Retrieve the most recent context for an Engagement.
- `ListStep` — `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps`: Retrieve a list of all Steps for an Engagement.
- `FetchStep` — `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{Sid}`: Retrieve a Step.
- `FetchStepContext` — `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{StepSid}/Context`: Retrieve the context for an Engagement Step.
- `FetchEngagement` — `GET /v1/Flows/{FlowSid}/Engagements/{Sid}`: Retrieve an Engagement
- `DeleteEngagement` — `DELETE /v1/Flows/{FlowSid}/Engagements/{Sid}`: Delete this Engagement and all Steps relating to it.
- `ListExecution` — `GET /v1/Flows/{FlowSid}/Executions`: Retrieve a list of all Executions for the Flow.
- `CreateExecution` — `POST /v1/Flows/{FlowSid}/Executions`: Triggers a new Execution for the Flow
- `FetchExecutionContext` — `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Context`: Retrieve the most recent context for an Execution.
- `ListExecutionStep` — `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps`: Retrieve a list of all Steps for an Execution.
- `FetchExecutionStep` — `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}`: Retrieve a Step.
- `FetchExecutionStepContext` — `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context`: Retrieve the context for an Execution Step.
- `FetchExecution` — `GET /v1/Flows/{FlowSid}/Executions/{Sid}`: Retrieve an Execution
- `UpdateExecution` — `POST /v1/Flows/{FlowSid}/Executions/{Sid}`: Update the status of an Execution to ended.
- `DeleteExecution` — `DELETE /v1/Flows/{FlowSid}/Executions/{Sid}`: Delete the Execution and all Steps relating to it.
- `FetchFlow` — `GET /v1/Flows/{Sid}`: Retrieve a specific Flow.
- `DeleteFlow` — `DELETE /v1/Flows/{Sid}`: Delete a specific Flow.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_studio_v1-1.55.0-openapi/`.
