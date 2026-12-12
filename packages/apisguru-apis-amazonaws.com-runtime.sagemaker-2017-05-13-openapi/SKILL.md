---
name: apisguru-apis-amazonaws-com-runtime-sagemaker-2017-05-13-openapi
description: Call the Amazon SageMaker Runtime API (version 2017-05-13, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-runtime.sagemaker-2017-05-13-openapi. Use when a task mentions Amazon SageMaker Runtime or operations such as InvokeEndpoint, InvokeEndpointAsync.
---

# Amazon SageMaker Runtime

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon SageMaker Runtime API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-runtime.sagemaker-2017-05-13-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-runtime.sagemaker-2017-05-13-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://runtime.sagemaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `InvokeEndpoint` — `POST /endpoints/{EndpointName}/invocations`: After you deploy a model into production using Amazon SageMaker hosting services, your client…
- `InvokeEndpointAsync` — `POST /endpoints/{EndpointName}/async-invocations#X-Amzn-SageMaker-InputLocation`: After you deploy a model into production using Amazon SageMaker hosting services, your client…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-runtime.sagemaker-2017-05-13-openapi/`.
