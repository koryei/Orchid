---
name: apisguru-apis-googleapis-com-youtubereporting-v1-openapi
description: Call the YouTube Reporting API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-youtubereporting-v1-openapi. Use when a task mentions YouTube Reporting API or operations such as youtubereporting.jobs.list, youtubereporting.jobs.create, youtubereporting.jobs.get.
---

# YouTube Reporting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the YouTube Reporting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-youtubereporting-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-youtubereporting-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://youtubereporting.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `youtubereporting.jobs.list` — `GET /v1/jobs`: Lists jobs.
- `youtubereporting.jobs.create` — `POST /v1/jobs`: Creates a job and returns it.
- `youtubereporting.jobs.get` — `GET /v1/jobs/{jobId}`: Gets a job.
- `youtubereporting.jobs.delete` — `DELETE /v1/jobs/{jobId}`: Deletes a job.
- `youtubereporting.jobs.reports.list` — `GET /v1/jobs/{jobId}/reports`: Lists reports created by a specific job.
- `youtubereporting.jobs.reports.get` — `GET /v1/jobs/{jobId}/reports/{reportId}`: Gets the metadata of a specific report.
- `youtubereporting.media.download` — `GET /v1/media/{resourceName}`: Method for media download.
- `youtubereporting.reportTypes.list` — `GET /v1/reportTypes`: Lists report types.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-youtubereporting-v1-openapi/`.
