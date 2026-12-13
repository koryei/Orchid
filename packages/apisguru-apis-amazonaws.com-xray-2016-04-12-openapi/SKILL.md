---
name: apisguru-apis-amazonaws-com-xray-2016-04-12-openapi
description: Call the AWS X-Ray API (version 2016-04-12, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-xray-2016-04-12-openapi. Use when a task mentions AWS X-Ray or operations such as BatchGetTraces, CreateGroup, CreateSamplingRule.
---

# AWS X-Ray

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS X-Ray API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-xray-2016-04-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-xray-2016-04-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://xray.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `BatchGetTraces` — `POST /Traces`: Retrieves a list of traces specified by ID.
- `CreateGroup` — `POST /CreateGroup`: Creates a group resource with a name and a filter expression.
- `CreateSamplingRule` — `POST /CreateSamplingRule`: Creates a rule to control sampling behavior for instrumented applications.
- `DeleteGroup` — `POST /DeleteGroup`: Deletes a group resource.
- `DeleteResourcePolicy` — `POST /DeleteResourcePolicy`: Deletes a resource policy from the target Amazon Web Services account.
- `DeleteSamplingRule` — `POST /DeleteSamplingRule`: Deletes a sampling rule.
- `GetEncryptionConfig` — `POST /EncryptionConfig`: Retrieves the current encryption configuration for X-Ray data.
- `GetGroup` — `POST /GetGroup`: Retrieves group resource details.
- `GetGroups` — `POST /Groups`: Retrieves all active group details.
- `GetInsight` — `POST /Insight`: Retrieves the summary information of an insight.
- `GetInsightEvents` — `POST /InsightEvents`: X-Ray reevaluates insights periodically until they're resolved, and records each intermediate…
- `GetInsightImpactGraph` — `POST /InsightImpactGraph`: Retrieves a service graph structure filtered by the specified insight.
- `GetInsightSummaries` — `POST /InsightSummaries`: Retrieves the summaries of all insights in the specified group matching the provided filter values.
- `GetSamplingRules` — `POST /GetSamplingRules`: Retrieves all sampling rules.
- `GetSamplingStatisticSummaries` — `POST /SamplingStatisticSummaries`: Retrieves information about recent sampling results for all sampling rules.
- `GetSamplingTargets` — `POST /SamplingTargets`: Requests a sampling quota for rules that the service is using to sample requests.
- `GetServiceGraph` — `POST /ServiceGraph`: Retrieves a document that describes services that process incoming requests, and downstream…
- `GetTimeSeriesServiceStatistics` — `POST /TimeSeriesServiceStatistics`: Get an aggregation of service statistics defined by a specific time range.
- `GetTraceGraph` — `POST /TraceGraph`: Retrieves a service graph for one or more specific trace IDs.
- `GetTraceSummaries` — `POST /TraceSummaries`: Retrieves IDs and annotations for traces available for a specified time frame using an optional…
- `ListResourcePolicies` — `POST /ListResourcePolicies`: Returns the list of resource policies in the target Amazon Web Services account.
- `ListTagsForResource` — `POST /ListTagsForResource`: Returns a list of tags that are applied to the specified Amazon Web Services X-Ray group or…
- `PutEncryptionConfig` — `POST /PutEncryptionConfig`: Updates the encryption configuration for X-Ray data.
- `PutResourcePolicy` — `POST /PutResourcePolicy`: Sets the resource policy to grant one or more Amazon Web Services services and accounts…
- `PutTelemetryRecords` — `POST /TelemetryRecords`: Used by the Amazon Web Services X-Ray daemon to upload telemetry.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-xray-2016-04-12-openapi/`.
