---
name: apisguru-apis-ebay-com-developer-analytics-v1-beta-0-0-openapi
description: Call the Analytics API API (version v1beta.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-developer-analytics-v1beta.0.0-openapi. Use when a task mentions Analytics API or operations such as getRateLimits, getUserRateLimits.
---

# Analytics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Analytics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-developer-analytics-v1_beta.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-developer-analytics-v1_beta.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (2)

- `getRateLimits` — `GET /rate_limit/`: This method retrieves the call limit and utilization data for an application.
- `getUserRateLimits` — `GET /user_rate_limit/`: This method retrieves the call limit and utilization data for an application user.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-developer-analytics-v1_beta.0.0-openapi/`.
