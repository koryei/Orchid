---
name: apisguru-apis-googleapis-com-admin-reports-v1-openapi
description: Call the Admin SDK API API (version reportsv1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-admin-reportsv1-openapi. Use when a task mentions Admin SDK API or operations such as reports.activities.list, reports.activities.watch, reports.customerUsageReports.get.
---

# Admin SDK API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Admin SDK API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-admin-reports_v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-admin-reports_v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://admin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `reports.activities.list` — `GET /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}`: Retrieves a list of activities for a specific customer's account and application such as the Admin…
- `reports.activities.watch` — `POST /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch`: Start receiving notifications for account activities.
- `reports.customerUsageReports.get` — `GET /admin/reports/v1/usage/dates/{date}`: Retrieves a report which is a collection of properties and statistics for a specific customer's…
- `reports.userUsageReport.get` — `GET /admin/reports/v1/usage/users/{userKey}/dates/{date}`: Retrieves a report which is a collection of properties and statistics for a set of users with the…
- `reports.entityUsageReports.get` — `GET /admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}`: Retrieves a report which is a collection of properties and statistics for entities used by users…
- `admin.channels.stop` — `POST /admin/reports_v1/channels/stop`: Stop watching resources through this channel.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-admin-reports_v1-openapi/`.
