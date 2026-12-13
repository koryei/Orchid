---
name: apisguru-apis-amazonaws-com-glue-2017-03-31-openapi
description: Call the AWS Glue API (version 2017-03-31, 202 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-glue-2017-03-31-openapi. Use when a task mentions AWS Glue or operations such as BatchCreatePartition, BatchDeleteConnection, BatchDeletePartition.
---

# AWS Glue

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Glue API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-glue-2017-03-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-glue-2017-03-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://glue.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 202 shown)

- `BatchCreatePartition` — `POST /#X-Amz-Target=AWSGlue.BatchCreatePartition`: Creates one or more partitions in a batch operation.
- `BatchDeleteConnection` — `POST /#X-Amz-Target=AWSGlue.BatchDeleteConnection`: Deletes a list of connection definitions from the Data Catalog.
- `BatchDeletePartition` — `POST /#X-Amz-Target=AWSGlue.BatchDeletePartition`: Deletes one or more partitions in a batch operation.
- `BatchDeleteTable` — `POST /#X-Amz-Target=AWSGlue.BatchDeleteTable`: Deletes multiple tables at once.
- `BatchDeleteTableVersion` — `POST /#X-Amz-Target=AWSGlue.BatchDeleteTableVersion`: Deletes a specified batch of versions of a table.
- `BatchGetBlueprints` — `POST /#X-Amz-Target=AWSGlue.BatchGetBlueprints`: Retrieves information about a list of blueprints.
- `BatchGetCrawlers` — `POST /#X-Amz-Target=AWSGlue.BatchGetCrawlers`: Returns a list of resource metadata for a given list of crawler names.
- `BatchGetCustomEntityTypes` — `POST /#X-Amz-Target=AWSGlue.BatchGetCustomEntityTypes`: Retrieves the details for the custom patterns specified by a list of names.
- `BatchGetDataQualityResult` — `POST /#X-Amz-Target=AWSGlue.BatchGetDataQualityResult`: Retrieves a list of data quality results for the specified result IDs.
- `BatchGetDevEndpoints` — `POST /#X-Amz-Target=AWSGlue.BatchGetDevEndpoints`: Returns a list of resource metadata for a given list of development endpoint names.
- `BatchGetJobs` — `POST /#X-Amz-Target=AWSGlue.BatchGetJobs`: Returns a list of resource metadata for a given list of job names.
- `BatchGetPartition` — `POST /#X-Amz-Target=AWSGlue.BatchGetPartition`: Retrieves partitions in a batch request.
- `BatchGetTriggers` — `POST /#X-Amz-Target=AWSGlue.BatchGetTriggers`: Returns a list of resource metadata for a given list of trigger names.
- `BatchGetWorkflows` — `POST /#X-Amz-Target=AWSGlue.BatchGetWorkflows`: Returns a list of resource metadata for a given list of workflow names.
- `BatchStopJobRun` — `POST /#X-Amz-Target=AWSGlue.BatchStopJobRun`: Stops one or more job runs for a specified job definition.
- `BatchUpdatePartition` — `POST /#X-Amz-Target=AWSGlue.BatchUpdatePartition`: Updates one or more partitions in a batch operation.
- `CancelDataQualityRuleRecommendationRun` — `POST /#X-Amz-Target=AWSGlue.CancelDataQualityRuleRecommendationRun`: Cancels the specified recommendation run that was being used to generate rules.
- `CancelDataQualityRulesetEvaluationRun` — `POST /#X-Amz-Target=AWSGlue.CancelDataQualityRulesetEvaluationRun`: Cancels a run where a ruleset is being evaluated against a data source.
- `CancelMLTaskRun` — `POST /#X-Amz-Target=AWSGlue.CancelMLTaskRun`: Cancels (stops) a task run.
- `CancelStatement` — `POST /#X-Amz-Target=AWSGlue.CancelStatement`: Cancels the statement.
- `CheckSchemaVersionValidity` — `POST /#X-Amz-Target=AWSGlue.CheckSchemaVersionValidity`: Validates the supplied schema.
- `CreateBlueprint` — `POST /#X-Amz-Target=AWSGlue.CreateBlueprint`: Registers a blueprint with Glue.
- `CreateClassifier` — `POST /#X-Amz-Target=AWSGlue.CreateClassifier`: Creates a classifier in the user's account.
- `CreateConnection` — `POST /#X-Amz-Target=AWSGlue.CreateConnection`: Creates a connection definition in the Data Catalog.
- `CreateCrawler` — `POST /#X-Amz-Target=AWSGlue.CreateCrawler`: Creates a new crawler with specified targets, role, configuration, and optional schedule.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-glue-2017-03-31-openapi/`.
