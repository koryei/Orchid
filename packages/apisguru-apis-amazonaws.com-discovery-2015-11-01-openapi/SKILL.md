---
name: apisguru-apis-amazonaws-com-discovery-2015-11-01-openapi
description: Call the AWS Application Discovery Service API (version 2015-11-01, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-discovery-2015-11-01-openapi. Use when a task mentions AWS Application Discovery Service or operations such as AssociateConfigurationItemsToApplication, BatchDeleteImportData, CreateApplication.
---

# AWS Application Discovery Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Application Discovery Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-discovery-2015-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-discovery-2015-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://discovery.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25)

- `AssociateConfigurationItemsToApplication` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.AssociateConfigurationItemsToApplication`: Associates one or more configuration items with an application.
- `BatchDeleteImportData` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.BatchDeleteImportData`: Deletes one or more import tasks, each identified by their import ID.
- `CreateApplication` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.CreateApplication`: Creates an application with the given name and description.
- `CreateTags` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.CreateTags`: Creates one or more tags for configuration items.
- `DeleteApplications` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DeleteApplications`: Deletes a list of applications and their associations with configuration items.
- `DeleteTags` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DeleteTags`: Deletes the association between configuration items and one or more tags.
- `DescribeAgents` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeAgents`: Lists agents or collectors as specified by ID or other filters.
- `DescribeConfigurations` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeConfigurations`: Retrieves attributes for a list of configuration item IDs.
- `DescribeContinuousExports` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeContinuousExports`: Lists exports as specified by ID.
- `DescribeExportConfigurations` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeExportConfigurations`: DescribeExportConfigurations is deprecated.
- `DescribeExportTasks` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeExportTasks`: Retrieve status of one or more export tasks.
- `DescribeImportTasks` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeImportTasks`: Returns an array of import tasks for your account, including status information, times, IDs, the…
- `DescribeTags` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DescribeTags`: Retrieves a list of configuration items that have tags as specified by the key-value pairs, name…
- `DisassociateConfigurationItemsFromApplication` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.DisassociateConfigurationItemsFromApplication`: Disassociates one or more configuration items from an application.
- `ExportConfigurations` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.ExportConfigurations`: Deprecated.
- `GetDiscoverySummary` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.GetDiscoverySummary`: Retrieves a short summary of discovered assets.
- `ListConfigurations` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.ListConfigurations`: Retrieves a list of configuration items as specified by the value passed to the required parameter…
- `ListServerNeighbors` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.ListServerNeighbors`: Retrieves a list of servers that are one network hop away from a specified server.
- `StartContinuousExport` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.StartContinuousExport`: Start the continuous flow of agent's discovered data into Amazon Athena.
- `StartDataCollectionByAgentIds` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.StartDataCollectionByAgentIds`: Instructs the specified agents to start collecting data.
- `StartExportTask` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.StartExportTask`: Begins the export of a discovered data report to an Amazon S3 bucket managed by Amazon Web Services.
- `StartImportTask` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.StartImportTask`: Starts an import task, which allows you to import details of your on-premises environment directly…
- `StopContinuousExport` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.StopContinuousExport`: Stop the continuous flow of agent's discovered data into Amazon Athena.
- `StopDataCollectionByAgentIds` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.StopDataCollectionByAgentIds`: Instructs the specified agents to stop collecting data.
- `UpdateApplication` — `POST /#X-Amz-Target=AWSPoseidonService_V2015_11_01.UpdateApplication`: Updates metadata about an application.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-discovery-2015-11-01-openapi/`.
