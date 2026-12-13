---
name: apisguru-apis-amazonaws-com-health-2016-08-04-openapi
description: Call the AWS Health APIs and Notifications API (version 2016-08-04, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-health-2016-08-04-openapi. Use when a task mentions AWS Health APIs and Notifications or operations such as DescribeAffectedAccountsForOrganization, DescribeAffectedEntities, DescribeAffectedEntitiesForOrganization.
---

# AWS Health APIs and Notifications

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Health APIs and Notifications API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-health-2016-08-04-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-health-2016-08-04-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://health.us-east-1.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `DescribeAffectedAccountsForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeAffectedAccountsForOrganization`: Returns a list of accounts in the organization from Organizations that are affected by the…
- `DescribeAffectedEntities` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntities`: Returns a list of entities that have been affected by the specified events, based on the specified…
- `DescribeAffectedEntitiesForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntitiesForOrganization`: Returns a list of entities that have been affected by one or more events for one or more accounts…
- `DescribeEntityAggregates` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEntityAggregates`: Returns the number of entities that are affected by each of the specified events.
- `DescribeEventAggregates` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEventAggregates`: Returns the number of events of each event type (issue, scheduled change, and account notification).
- `DescribeEventDetails` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEventDetails`: Returns detailed information about one or more specified events.
- `DescribeEventDetailsForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEventDetailsForOrganization`: Returns detailed information about one or more specified events for one or more Amazon Web…
- `DescribeEventTypes` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEventTypes`: Returns the event types that meet the specified filter criteria.
- `DescribeEvents` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEvents`: Returns information about events that meet the specified filter criteria.
- `DescribeEventsForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeEventsForOrganization`: Returns information about events across your organization in Organizations.
- `DescribeHealthServiceStatusForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.DescribeHealthServiceStatusForOrganization`: This operation provides status information on enabling or disabling Health to work with your…
- `DisableHealthServiceAccessForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.DisableHealthServiceAccessForOrganization`: Disables Health from working with Organizations.
- `EnableHealthServiceAccessForOrganization` — `POST /#X-Amz-Target=AWSHealth_20160804.EnableHealthServiceAccessForOrganization`: Enables Health to work with Organizations.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-health-2016-08-04-openapi/`.
