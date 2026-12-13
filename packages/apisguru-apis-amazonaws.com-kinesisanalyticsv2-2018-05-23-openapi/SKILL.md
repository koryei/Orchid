---
name: apisguru-apis-amazonaws-com-kinesisanalyticsv2-2018-05-23-edc1e
description: Call the Amazon Kinesis Analytics API (version 2018-05-23, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesisanalyticsv2-2018-05-23-openapi. Use when a task mentions Amazon Kinesis Analytics or operations such as AddApplicationCloudWatchLoggingOption, AddApplicationInput, AddApplicationInputProcessingConfiguration.
---

# Amazon Kinesis Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesisanalyticsv2-2018-05-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesisanalyticsv2-2018-05-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesisanalytics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `AddApplicationCloudWatchLoggingOption` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationCloudWatchLoggingOption`: Adds an Amazon CloudWatch log stream to monitor application configuration errors.
- `AddApplicationInput` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationInput`: Adds a streaming source to your SQL-based Kinesis Data Analytics application.
- `AddApplicationInputProcessingConfiguration` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationInputProcessingConfiguration`: Adds an InputProcessingConfiguration to a SQL-based Kinesis Data Analytics application.
- `AddApplicationOutput` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationOutput`: Adds an external destination to your SQL-based Kinesis Data Analytics application.
- `AddApplicationReferenceDataSource` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationReferenceDataSource`: Adds a reference data source to an existing SQL-based Kinesis Data Analytics application.
- `AddApplicationVpcConfiguration` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.AddApplicationVpcConfiguration`: Adds a Virtual Private Cloud (VPC) configuration to the application.
- `CreateApplication` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.CreateApplication`: Creates a Kinesis Data Analytics application.
- `CreateApplicationPresignedUrl` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.CreateApplicationPresignedUrl`: Creates and returns a URL that you can use to connect to an application's extension.
- `CreateApplicationSnapshot` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.CreateApplicationSnapshot`: Creates a snapshot of the application's state data.
- `DeleteApplication` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplication`: Deletes the specified application.
- `DeleteApplicationCloudWatchLoggingOption` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationCloudWatchLoggingOption`: Deletes an Amazon CloudWatch log stream from an Kinesis Data Analytics application.
- `DeleteApplicationInputProcessingConfiguration` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationInputProcessingConfiguration`: Deletes an InputProcessingConfiguration from an input.
- `DeleteApplicationOutput` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationOutput`: Deletes the output destination configuration from your SQL-based Kinesis Data Analytics…
- `DeleteApplicationReferenceDataSource` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationReferenceDataSource`: Deletes a reference data source configuration from the specified SQL-based Kinesis Data Analytics…
- `DeleteApplicationSnapshot` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationSnapshot`: Deletes a snapshot of application state.
- `DeleteApplicationVpcConfiguration` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DeleteApplicationVpcConfiguration`: Removes a VPC configuration from a Kinesis Data Analytics application.
- `DescribeApplication` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplication`: Returns information about a specific Kinesis Data Analytics application.
- `DescribeApplicationSnapshot` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplicationSnapshot`: Returns information about a snapshot of application state data.
- `DescribeApplicationVersion` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DescribeApplicationVersion`: Provides a detailed description of a specified version of the application.
- `DiscoverInputSchema` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.DiscoverInputSchema`: Infers a schema for a SQL-based Kinesis Data Analytics application by evaluating sample records on…
- `ListApplicationSnapshots` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.ListApplicationSnapshots`: Lists information about the current application snapshots.
- `ListApplicationVersions` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.ListApplicationVersions`: Lists all the versions for the specified application, including versions that were rolled back.
- `ListApplications` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.ListApplications`: Returns a list of Kinesis Data Analytics applications in your account.
- `ListTagsForResource` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.ListTagsForResource`: Retrieves the list of key-value tags assigned to the application.
- `RollbackApplication` — `POST /#X-Amz-Target=KinesisAnalytics_20180523.RollbackApplication`: Reverts the application to the previous running version.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesisanalyticsv2-2018-05-23-openapi/`.
