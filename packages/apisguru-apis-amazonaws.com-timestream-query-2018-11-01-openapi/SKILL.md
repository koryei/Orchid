---
name: apisguru-apis-amazonaws-com-timestream-query-2018-11-01-openapi
description: Call the Amazon Timestream Query API (version 2018-11-01, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-timestream-query-2018-11-01-openapi. Use when a task mentions Amazon Timestream Query or operations such as CancelQuery, CreateScheduledQuery, DeleteScheduledQuery.
---

# Amazon Timestream Query

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Timestream Query API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-timestream-query-2018-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-timestream-query-2018-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://query.timestream.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CancelQuery` — `POST /#X-Amz-Target=Timestream_20181101.CancelQuery`: Cancels a query that has been issued.
- `CreateScheduledQuery` — `POST /#X-Amz-Target=Timestream_20181101.CreateScheduledQuery`: Create a scheduled query that will be run on your behalf at the configured schedule.
- `DeleteScheduledQuery` — `POST /#X-Amz-Target=Timestream_20181101.DeleteScheduledQuery`: Deletes a given scheduled query.
- `DescribeEndpoints` — `POST /#X-Amz-Target=Timestream_20181101.DescribeEndpoints`: DescribeEndpoints returns a list of available endpoints to make Timestream API calls against.
- `DescribeScheduledQuery` — `POST /#X-Amz-Target=Timestream_20181101.DescribeScheduledQuery`: Provides detailed information about a scheduled query.
- `ExecuteScheduledQuery` — `POST /#X-Amz-Target=Timestream_20181101.ExecuteScheduledQuery`: You can use this API to run a scheduled query manually.
- `ListScheduledQueries` — `POST /#X-Amz-Target=Timestream_20181101.ListScheduledQueries`: Gets a list of all scheduled queries in the caller's Amazon account and Region.
- `ListTagsForResource` — `POST /#X-Amz-Target=Timestream_20181101.ListTagsForResource`: List all tags on a Timestream query resource.
- `PrepareQuery` — `POST /#X-Amz-Target=Timestream_20181101.PrepareQuery`: A synchronous operation that allows you to submit a query with parameters to be stored by…
- `Query` — `POST /#X-Amz-Target=Timestream_20181101.Query`: Query is a synchronous operation that enables you to run a query against your Amazon Timestream…
- `TagResource` — `POST /#X-Amz-Target=Timestream_20181101.TagResource`: Associate a set of tags with a Timestream resource.
- `UntagResource` — `POST /#X-Amz-Target=Timestream_20181101.UntagResource`: Removes the association of tags from a Timestream query resource.
- `UpdateScheduledQuery` — `POST /#X-Amz-Target=Timestream_20181101.UpdateScheduledQuery`: Update a scheduled query.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-timestream-query-2018-11-01-openapi/`.
