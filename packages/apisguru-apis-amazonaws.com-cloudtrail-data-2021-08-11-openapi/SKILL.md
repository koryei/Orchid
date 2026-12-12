---
name: apisguru-apis-amazonaws-com-cloudtrail-data-2021-08-11-openapi
description: Call the AWS CloudTrail Data Service API (version 2021-08-11, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudtrail-data-2021-08-11-openapi. Use when a task mentions AWS CloudTrail Data Service or operations such as PutAuditEvents.
---

# AWS CloudTrail Data Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CloudTrail Data Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudtrail-data-2021-08-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudtrail-data-2021-08-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudtrail-data.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `PutAuditEvents` — `POST /PutAuditEvents#channelArn`: Ingests your application events into CloudTrail Lake.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudtrail-data-2021-08-11-openapi/`.
