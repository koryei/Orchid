---
name: apisguru-apis-amazonaws-com-cloudtrail-2013-11-01-openapi
description: Call the AWS CloudTrail API (version 2013-11-01, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudtrail-2013-11-01-openapi. Use when a task mentions AWS CloudTrail or operations such as AddTags, CancelQuery, CreateChannel.
---

# AWS CloudTrail

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CloudTrail API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudtrail-2013-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudtrail-2013-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudtrail.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 46 shown)

- `AddTags` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.AddTags`: Adds one or more tags to a trail, event data store, or channel, up to a limit of 50.
- `CancelQuery` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.CancelQuery`: Cancels a query if the query is not in a terminated state, such as CANCELLED , FAILED , TIMEDOUT …
- `CreateChannel` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.CreateChannel`: Creates a channel for CloudTrail to ingest events from a partner or external source.
- `CreateEventDataStore` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.CreateEventDataStore`: Creates a new event data store.
- `CreateTrail` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.CreateTrail`: Creates a trail that specifies the settings for delivery of log data to an Amazon S3 bucket.
- `DeleteChannel` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DeleteChannel`: Deletes a channel.
- `DeleteEventDataStore` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DeleteEventDataStore`: Disables the event data store specified by EventDataStore , which accepts an event data store ARN.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DeleteResourcePolicy`: Deletes the resource-based policy attached to the CloudTrail channel.
- `DeleteTrail` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DeleteTrail`: Deletes a trail.
- `DeregisterOrganizationDelegatedAdmin` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DeregisterOrganizationDelegatedAdmin`: Removes CloudTrail delegated administrator permissions from a member account in an organization.
- `DescribeQuery` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DescribeQuery`: Returns metadata about a query, including query run time in milliseconds, number of events scanned…
- `DescribeTrails` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.DescribeTrails`: Retrieves settings for one or more trails associated with the current Region for your account.
- `GetChannel` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetChannel`: Returns information about a specific channel.
- `GetEventDataStore` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetEventDataStore`: Returns information about an event data store specified as either an ARN or the ID portion of the…
- `GetEventSelectors` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetEventSelectors`: Describes the settings for the event selectors that you configured for your trail.
- `GetImport` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetImport`: Returns information about a specific import.
- `GetInsightSelectors` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetInsightSelectors`: Describes the settings for the Insights event selectors that you configured for your trail.
- `GetQueryResults` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetQueryResults`: Gets event data results of a query.
- `GetResourcePolicy` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetResourcePolicy`: Retrieves the JSON text of the resource-based policy document attached to the CloudTrail channel.
- `GetTrail` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetTrail`: Returns settings information for a specified trail.
- `GetTrailStatus` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.GetTrailStatus`: Returns a JSON-formatted list of information about the specified trail.
- `ListChannels` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.ListChannels`: Lists the channels in the current account, and their source names.
- `ListEventDataStores` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.ListEventDataStores`: Returns information about all event data stores in the account, in the current Region.
- `ListImportFailures` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.ListImportFailures`: Returns a list of failures for the specified import.
- `ListImports` — `POST /#X-Amz-Target=com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.ListImports`: Returns information on all imports, or a select set of imports by ImportStatus or Destination .

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudtrail-2013-11-01-openapi/`.
