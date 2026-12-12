---
name: apisguru-apis-amazonaws-com-sagemaker-featurestore-runtime-33dc5
description: Call the Amazon SageMaker Feature Store Runtime API (version 2020-07-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-featurestore-runtime-2020-07-01-openapi. Use when a task mentions Amazon SageMaker Feature Store Runtime or operations such as BatchGetRecord, DeleteRecord, GetRecord.
---

# Amazon SageMaker Feature Store Runtime

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon SageMaker Feature Store Runtime API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sagemaker-featurestore-runtime-2020-07-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sagemaker-featurestore-runtime-2020-07-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://featurestore-runtime.sagemaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `BatchGetRecord` — `POST /BatchGetRecord`: Retrieves a batch of Records from a FeatureGroup .
- `DeleteRecord` — `DELETE /FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString&EventTime`: Deletes a Record from a FeatureGroup in the OnlineStore .
- `GetRecord` — `GET /FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString`: Use for OnlineStore serving from a FeatureStore .
- `PutRecord` — `PUT /FeatureGroup/{FeatureGroupName}`: The PutRecord API is used to ingest a list of Records into your feature group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sagemaker-featurestore-runtime-2020-07-01-openapi/`.
