---
name: apisguru-apis-amazonaws-com-applicationcostprofiler-2020-0-f2cdd
description: Call the AWS Application Cost Profiler API (version 2020-09-10, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-applicationcostprofiler-2020-09-10-openapi. Use when a task mentions AWS Application Cost Profiler or operations such as GetReportDefinition, UpdateReportDefinition, DeleteReportDefinition.
---

# AWS Application Cost Profiler

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Application Cost Profiler API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-applicationcostprofiler-2020-09-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-applicationcostprofiler-2020-09-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://application-cost-profiler.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `GetReportDefinition` — `GET /reportDefinition/{reportId}`: Retrieves the definition of a report already configured in AWS Application Cost Profiler.
- `UpdateReportDefinition` — `PUT /reportDefinition/{reportId}`: Updates existing report in AWS Application Cost Profiler.
- `DeleteReportDefinition` — `DELETE /reportDefinition/{reportId}`: Deletes the specified report definition in AWS Application Cost Profiler.
- `ImportApplicationUsage` — `POST /importApplicationUsage`: Ingests application usage data from Amazon Simple Storage Service (Amazon S3).
- `ListReportDefinitions` — `GET /reportDefinition`: Retrieves a list of all reports and their configurations for your AWS account.
- `PutReportDefinition` — `POST /reportDefinition`: Creates the report definition for a report in Application Cost Profiler.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-applicationcostprofiler-2020-09-10-openapi/`.
