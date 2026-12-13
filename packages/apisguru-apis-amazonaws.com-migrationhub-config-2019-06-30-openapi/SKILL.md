---
name: apisguru-apis-amazonaws-com-migrationhub-config-2019-06-30-2fc19
description: Call the AWS Migration Hub Config API (version 2019-06-30, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-migrationhub-config-2019-06-30-openapi. Use when a task mentions AWS Migration Hub Config or operations such as CreateHomeRegionControl, DescribeHomeRegionControls, GetHomeRegion.
---

# AWS Migration Hub Config

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Migration Hub Config API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-migrationhub-config-2019-06-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-migrationhub-config-2019-06-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://migrationhub-config.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (3)

- `CreateHomeRegionControl` — `POST /#X-Amz-Target=AWSMigrationHubMultiAccountService.CreateHomeRegionControl`: This API sets up the home region for the calling account only.
- `DescribeHomeRegionControls` — `POST /#X-Amz-Target=AWSMigrationHubMultiAccountService.DescribeHomeRegionControls`: This API permits filtering on the ControlId and HomeRegion fields.
- `GetHomeRegion` — `POST /#X-Amz-Target=AWSMigrationHubMultiAccountService.GetHomeRegion`: Returns the calling account’s home region, if configured.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-migrationhub-config-2019-06-30-openapi/`.
