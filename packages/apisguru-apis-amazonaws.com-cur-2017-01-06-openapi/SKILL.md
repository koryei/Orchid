---
name: apisguru-apis-amazonaws-com-cur-2017-01-06-openapi
description: Call the AWS Cost and Usage Report Service API (version 2017-01-06, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cur-2017-01-06-openapi. Use when a task mentions AWS Cost and Usage Report Service or operations such as DeleteReportDefinition, DescribeReportDefinitions, ModifyReportDefinition.
---

# AWS Cost and Usage Report Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Cost and Usage Report Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cur-2017-01-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cur-2017-01-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cur.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `DeleteReportDefinition` — `POST /#X-Amz-Target=AWSOrigamiServiceGatewayService.DeleteReportDefinition`: Deletes the specified report.
- `DescribeReportDefinitions` — `POST /#X-Amz-Target=AWSOrigamiServiceGatewayService.DescribeReportDefinitions`: Lists the AWS Cost and Usage reports available to this account.
- `ModifyReportDefinition` — `POST /#X-Amz-Target=AWSOrigamiServiceGatewayService.ModifyReportDefinition`: Allows you to programatically update your report preferences.
- `PutReportDefinition` — `POST /#X-Amz-Target=AWSOrigamiServiceGatewayService.PutReportDefinition`: Creates a new report using the description that you provide.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cur-2017-01-06-openapi/`.
