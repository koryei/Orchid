---
name: apisguru-apis-amazonaws-com-internetmonitor-2021-06-03-openapi
description: Call the Amazon CloudWatch Internet Monitor API (version 2021-06-03, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-internetmonitor-2021-06-03-openapi. Use when a task mentions Amazon CloudWatch Internet Monitor or operations such as ListMonitors, CreateMonitor, GetMonitor.
---

# Amazon CloudWatch Internet Monitor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudWatch Internet Monitor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-internetmonitor-2021-06-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-internetmonitor-2021-06-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://internetmonitor.{region}.api.aws`.
4. Authentication: API key (`hmac`).

## Operations (10)

- `ListMonitors` — `GET /v20210603/Monitors`: Lists all of your monitors for Amazon CloudWatch Internet Monitor and their statuses, along with…
- `CreateMonitor` — `POST /v20210603/Monitors`: Creates a monitor in Amazon CloudWatch Internet Monitor.
- `GetMonitor` — `GET /v20210603/Monitors/{MonitorName}`: Gets information about a monitor in Amazon CloudWatch Internet Monitor based on a monitor name.
- `DeleteMonitor` — `DELETE /v20210603/Monitors/{MonitorName}`: Deletes a monitor in Amazon CloudWatch Internet Monitor.
- `UpdateMonitor` — `PATCH /v20210603/Monitors/{MonitorName}`: Updates a monitor.
- `GetHealthEvent` — `GET /v20210603/Monitors/{MonitorName}/HealthEvents/{EventId}`: Gets information the Amazon CloudWatch Internet Monitor has created and stored about a health…
- `ListHealthEvents` — `GET /v20210603/Monitors/{MonitorName}/HealthEvents`: Lists all health events for a monitor in Amazon CloudWatch Internet Monitor.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags for a resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Adds a tag to a resource.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes a tag from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-internetmonitor-2021-06-03-openapi/`.
