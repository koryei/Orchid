---
name: apisguru-apis-amazonaws-com-osis-2022-01-01-openapi
description: Call the Amazon OpenSearch Ingestion API (version 2022-01-01, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-osis-2022-01-01-openapi. Use when a task mentions Amazon OpenSearch Ingestion or operations such as CreatePipeline, DeletePipeline, GetPipeline.
---

# Amazon OpenSearch Ingestion

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon OpenSearch Ingestion API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-osis-2022-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-osis-2022-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://osis.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (14)

- `CreatePipeline` — `POST /2022-01-01/osis/createPipeline`: Creates an OpenSearch Ingestion pipeline.
- `DeletePipeline` — `DELETE /2022-01-01/osis/deletePipeline/{PipelineName}`: Deletes an OpenSearch Ingestion pipeline.
- `GetPipeline` — `GET /2022-01-01/osis/getPipeline/{PipelineName}`: Retrieves information about an OpenSearch Ingestion pipeline.
- `GetPipelineBlueprint` — `GET /2022-01-01/osis/getPipelineBlueprint/{BlueprintName}`: Retrieves information about a specific blueprint for OpenSearch Ingestion.
- `GetPipelineChangeProgress` — `GET /2022-01-01/osis/getPipelineChangeProgress/{PipelineName}`: Returns progress information for the current change happening on an OpenSearch Ingestion pipeline.
- `ListPipelineBlueprints` — `POST /2022-01-01/osis/listPipelineBlueprints`: Retrieves a list of all available blueprints for Data Prepper.
- `ListPipelines` — `GET /2022-01-01/osis/listPipelines`: Lists all OpenSearch Ingestion pipelines in the current Amazon Web Services account and Region.
- `ListTagsForResource` — `GET /2022-01-01/osis/listTagsForResource/#arn`: Lists all resource tags associated with an OpenSearch Ingestion pipeline.
- `StartPipeline` — `PUT /2022-01-01/osis/startPipeline/{PipelineName}`: Starts an OpenSearch Ingestion pipeline.
- `StopPipeline` — `PUT /2022-01-01/osis/stopPipeline/{PipelineName}`: Stops an OpenSearch Ingestion pipeline.
- `TagResource` — `POST /2022-01-01/osis/tagResource/#arn`: Tags an OpenSearch Ingestion pipeline.
- `UntagResource` — `POST /2022-01-01/osis/untagResource/#arn`: Removes one or more tags from an OpenSearch Ingestion pipeline.
- `UpdatePipeline` — `PUT /2022-01-01/osis/updatePipeline/{PipelineName}`: Updates an OpenSearch Ingestion pipeline.
- `ValidatePipeline` — `POST /2022-01-01/osis/validatePipeline`: Checks whether an OpenSearch Ingestion pipeline configuration is valid prior to creation.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-osis-2022-01-01-openapi/`.
