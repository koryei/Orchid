---
name: apisguru-apis-amazonaws-com-logs-2014-03-28-openapi
description: Call the Amazon CloudWatch Logs API (version 2014-03-28, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-logs-2014-03-28-openapi. Use when a task mentions Amazon CloudWatch Logs or operations such as AssociateKmsKey, CancelExportTask, CreateExportTask.
---

# Amazon CloudWatch Logs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudWatch Logs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-logs-2014-03-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-logs-2014-03-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://logs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 51 shown)

- `AssociateKmsKey` — `POST /#X-Amz-Target=Logs_20140328.AssociateKmsKey`: Associates the specified KMS key with either one log group in the account, or with all stored…
- `CancelExportTask` — `POST /#X-Amz-Target=Logs_20140328.CancelExportTask`: Cancels the specified export task.
- `CreateExportTask` — `POST /#X-Amz-Target=Logs_20140328.CreateExportTask`: Creates an export task so that you can efficiently export data from a log group to an Amazon S3…
- `CreateLogGroup` — `POST /#X-Amz-Target=Logs_20140328.CreateLogGroup`: Creates a log group with the specified name.
- `CreateLogStream` — `POST /#X-Amz-Target=Logs_20140328.CreateLogStream`: Creates a log stream for the specified log group.
- `DeleteAccountPolicy` — `POST /#X-Amz-Target=Logs_20140328.DeleteAccountPolicy`: Deletes a CloudWatch Logs account policy.
- `DeleteDataProtectionPolicy` — `POST /#X-Amz-Target=Logs_20140328.DeleteDataProtectionPolicy`: Deletes the data protection policy from the specified log group.
- `DeleteDestination` — `POST /#X-Amz-Target=Logs_20140328.DeleteDestination`: Deletes the specified destination, and eventually disables all the subscription filters that…
- `DeleteLogGroup` — `POST /#X-Amz-Target=Logs_20140328.DeleteLogGroup`: Deletes the specified log group and permanently deletes all the archived log events associated…
- `DeleteLogStream` — `POST /#X-Amz-Target=Logs_20140328.DeleteLogStream`: Deletes the specified log stream and permanently deletes all the archived log events associated…
- `DeleteMetricFilter` — `POST /#X-Amz-Target=Logs_20140328.DeleteMetricFilter`: Deletes the specified metric filter.
- `DeleteQueryDefinition` — `POST /#X-Amz-Target=Logs_20140328.DeleteQueryDefinition`: Deletes a saved CloudWatch Logs Insights query definition.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=Logs_20140328.DeleteResourcePolicy`: Deletes a resource policy from this account.
- `DeleteRetentionPolicy` — `POST /#X-Amz-Target=Logs_20140328.DeleteRetentionPolicy`: Deletes the specified retention policy.
- `DeleteSubscriptionFilter` — `POST /#X-Amz-Target=Logs_20140328.DeleteSubscriptionFilter`: Deletes the specified subscription filter.
- `DescribeAccountPolicies` — `POST /#X-Amz-Target=Logs_20140328.DescribeAccountPolicies`: Returns a list of all CloudWatch Logs account policies in the account.
- `DescribeDestinations` — `POST /#X-Amz-Target=Logs_20140328.DescribeDestinations`: Lists all your destinations.
- `DescribeExportTasks` — `POST /#X-Amz-Target=Logs_20140328.DescribeExportTasks`: Lists the specified export tasks.
- `DescribeLogGroups` — `POST /#X-Amz-Target=Logs_20140328.DescribeLogGroups`: Lists the specified log groups.
- `DescribeLogStreams` — `POST /#X-Amz-Target=Logs_20140328.DescribeLogStreams`: Lists the log streams for the specified log group.
- `DescribeMetricFilters` — `POST /#X-Amz-Target=Logs_20140328.DescribeMetricFilters`: Lists the specified metric filters.
- `DescribeQueries` — `POST /#X-Amz-Target=Logs_20140328.DescribeQueries`: Returns a list of CloudWatch Logs Insights queries that are scheduled, running, or have been run…
- `DescribeQueryDefinitions` — `POST /#X-Amz-Target=Logs_20140328.DescribeQueryDefinitions`: This operation returns a paginated list of your saved CloudWatch Logs Insights query definitions.
- `DescribeResourcePolicies` — `POST /#X-Amz-Target=Logs_20140328.DescribeResourcePolicies`: Lists the resource policies in this account.
- `DescribeSubscriptionFilters` — `POST /#X-Amz-Target=Logs_20140328.DescribeSubscriptionFilters`: Lists the subscription filters for the specified log group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-logs-2014-03-28-openapi/`.
