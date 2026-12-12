---
name: apisguru-apis-nexmo-com-reports-2-2-2-openapi
description: Call the Reports API API (version 2.2.2, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-reports-2.2.2-openapi. Use when a task mentions Reports API or operations such as list-reports, create-async-report, get-records.
---

# Reports API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reports API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-reports-2.2.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-reports-2.2.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (6)

- `list-reports` — `GET /v2/reports`: List reports
- `create-async-report` — `POST /v2/reports`: Create an asynchronous report
- `get-records` — `GET /v2/reports/records`: Load records synchronously
- `get-report` — `GET /v2/reports/{report_id}`: Get status of report
- `cancel-report` — `DELETE /v2/reports/{report_id}`: Cancel the execution of a report
- `download-report` — `GET /v3/media/{file_id}`: Get report data

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-reports-2.2.2-openapi/`.
