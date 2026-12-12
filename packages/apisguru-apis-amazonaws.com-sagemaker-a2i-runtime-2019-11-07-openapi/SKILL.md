---
name: apisguru-apis-amazonaws-com-sagemaker-a2i-runtime-2019-11-18ba0
description: Call the Amazon Augmented AI Runtime API (version 2019-11-07, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-a2i-runtime-2019-11-07-openapi. Use when a task mentions Amazon Augmented AI Runtime or operations such as DescribeHumanLoop, DeleteHumanLoop, ListHumanLoops.
---

# Amazon Augmented AI Runtime

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Augmented AI Runtime API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sagemaker-a2i-runtime-2019-11-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sagemaker-a2i-runtime-2019-11-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://a2i-runtime.sagemaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (5)

- `DescribeHumanLoop` — `GET /human-loops/{HumanLoopName}`: Returns information about the specified human loop.
- `DeleteHumanLoop` — `DELETE /human-loops/{HumanLoopName}`: Deletes the specified human loop for a flow definition.
- `ListHumanLoops` — `GET /human-loops#FlowDefinitionArn`: Returns information about human loops, given the specified parameters.
- `StartHumanLoop` — `POST /human-loops`: Starts a human loop, provided that at least one activation condition is met.
- `StopHumanLoop` — `POST /human-loops/stop`: Stops the specified human loop.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sagemaker-a2i-runtime-2019-11-07-openapi/`.
