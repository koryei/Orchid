---
name: apisguru-apis-superset-apache-local-superset-v1-openapi
description: Call the Superset API (version v1, 120 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-superset.apache.local-superset-v1-openapi. Use when a task mentions Superset, or charts, dashboards, datasets, database connections, saved queries, report schedules, annotation layers or CSS templates in Superset.
---

# Superset

<!-- orchid-docs: polished -->

## When to use this

Use this package when you need to talk to a Superset server and want typed methods or ready-made MCP tools instead of writing HTTP calls by hand. Superset is a business-intelligence web app: it connects to databases and shows the results as charts and dashboards.

## Triggers

Typical requests that should bring you here:

- "List the charts in Superset", "create a chart", "export these charts as a zip", "get the data behind chart 12".
- "Show the dashboards", "what charts are on dashboard 3", "download the dashboard thumbnail", "export a dashboard as YAML".
- "List database connections", "test this database connection", "list the schemas of database 2", "give me the SELECT * for table orders", "which charts use this dataset".
- "Refresh a dataset", "create a saved query", "list saved queries", "export saved queries".
- "List report schedules or alerts", "show the logs of a report schedule".
- "Log in to Superset and get a token", "refresh my access token", "get the CSRF token", "what does the menu contain".
- "Create an annotation layer", "add an annotation", "list CSS templates", "invalidate the cache for these datasources".

## How to use it

1. SDK: the client lives in `src/client.ts` of `packages/apisguru-apis-superset.apache.local-superset-v1-openapi/`. `OrchidClient` has one typed method per operation, and `SDK_ENDPOINTS` lists them all (method, path, operation id).
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation, with a strict input schema; `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `http://superset.apache.local/api/v1` (`DEFAULT_BASE_URL`). Override it with the `baseUrl` option.
4. Authentication: HTTP Bearer tokens (`jwt`, and `jwt_refresh` for `POST /security/refresh`). Get a token with `login({ username, password, provider: "db" })` and send it with `headers: { Authorization: "Bearer <token>" }`.

## Key operations

- Charts: `listCharts` (`GET /chart/`), `createChart` (`POST /chart/`), `getChartData` (`POST /chart/data`), `exportCharts` (`GET /chart/export/`).
- Dashboards: `listDashboards`, `getDashboard` (`GET /dashboard/{id_or_slug}`), `getDashboardCharts`, `exportDashboards`.
- Databases and datasets: `listDatabases`, `testDatabaseConnection`, `getDatabaseSchemas`, `listDatasets`, `refreshDataset`.
- Queries and reports: `listSavedQueries`, `listQueries`, `listReportSchedules`, `listReportScheduleLogs`.
- Security: `login`, `refreshAccessToken`, `getCsrfToken`.

The full list is in `SDK_ENDPOINTS`; the OpenAPI document `specs/valid/apisguru-apis-superset.apache.local-superset-v1-openapi.json` describes every path, parameter and schema.

## Notes

- Path parameters are positional: `getAnnotation(4, 9)` calls `GET /annotation_layer/4/annotation/9`.
- Operations with a JSON body take it as the next argument, for example `createChart({ slice_name: "Revenue" })`; import operations take a `FormData`.
- Most methods return JSON. `exportCharts`, `exportDatabases`, `exportSavedQueries` and the screenshot/thumbnail calls return a `Blob`; `exportDashboards` and `exportDatasets` return text.
- Failures raise `ApiError` with `status` and `body`. Retries cover 429, 502, 503 and 504 responses up to `maxRetries` (default 2).

## Verify

Run `bun test` inside `packages/apisguru-apis-superset.apache.local-superset-v1-openapi/`.
