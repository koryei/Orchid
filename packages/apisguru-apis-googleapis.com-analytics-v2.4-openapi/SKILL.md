---
name: apisguru-apis-googleapis-com-analytics-v2-4-openapi
description: Call the Google Analytics API (version v2.4, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analytics-v2.4-openapi. Use when a task mentions Google Analytics or operations such as analytics.data.get, analytics.management.accounts.list, analytics.management.webproperties.list.
---

# Google Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analytics-v2.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analytics-v2.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/analytics/v2.4`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `analytics.data.get` — `GET /data`: Returns Analytics report data for a view (profile).
- `analytics.management.accounts.list` — `GET /management/accounts`: Lists all accounts to which the user has access.
- `analytics.management.webproperties.list` — `GET /management/accounts/{accountId}/webproperties`: Lists web properties to which the user has access.
- `analytics.management.profiles.list` — `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles`: Lists views (profiles) to which the user has access.
- `analytics.management.goals.list` — `GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals`: Lists goals to which the user has access.
- `analytics.management.segments.list` — `GET /management/segments`: Lists advanced segments to which the user has access.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analytics-v2.4-openapi/`.
