---
name: apisguru-apis-crossbrowsertesting-com-3-0-0-openapi
description: Call the Crossbrowsertesting.com Screenshot Comparisons API API (version 3.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-crossbrowsertesting.com-3.0.0-openapi. Use when a task mentions Crossbrowsertesting.com Screenshot Comparisons API or operations such as GET /screenshots/{targetscreenshottestid}/{targetversionid}/comparison/parallel/{baseversionid}, GET /screenshots/{targetscreenshottestid}/{targetversionid}/comparison/{baseresultid}, GET /screenshots/{targetscreenshottestid}/{targetversionid}/{targetresultid}/comparison/{baseresultid}.
---

# Crossbrowsertesting.com Screenshot Comparisons API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Crossbrowsertesting.com Screenshot Comparisons API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-crossbrowsertesting.com-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-crossbrowsertesting.com-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://crossbrowsertesting.com/api/v3`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (3)

- `GET /screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/parallel/{base_version_id}`: Compare Screenshot Test Versions
- `GET /screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/{base_result_id}`: Compare Full Screenshot Test
- `GET /screenshots/{target_screenshot_test_id}/{target_version_id}/{target_result_id}/comparison/{base_result_id}`: Compare Single Screenshot

## Verify

Run `bun test` inside `packages/apisguru-apis-crossbrowsertesting.com-3.0.0-openapi/`.
