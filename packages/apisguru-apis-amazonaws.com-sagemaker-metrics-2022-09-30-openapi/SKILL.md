---
name: apisguru-apis-amazonaws-com-sagemaker-metrics-2022-09-30-openapi
description: Call the Amazon SageMaker Metrics Service API (version 2022-09-30, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-metrics-2022-09-30-openapi. Use when a task mentions Amazon SageMaker Metrics Service or operations such as BatchPutMetrics.
---

# Amazon SageMaker Metrics Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon SageMaker Metrics Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sagemaker-metrics-2022-09-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sagemaker-metrics-2022-09-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://metrics.sagemaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `BatchPutMetrics` — `PUT /BatchPutMetrics`: Used to ingest training metrics into SageMaker.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sagemaker-metrics-2022-09-30-openapi/`.
