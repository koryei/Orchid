---
name: apisguru-apis-amazonaws-com-rum-2018-05-10-openapi
description: Call the CloudWatch RUM API (version 2018-05-10, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rum-2018-05-10-openapi. Use when a task mentions CloudWatch RUM or operations such as BatchCreateRumMetricDefinitions, UpdateRumMetricDefinition, BatchDeleteRumMetricDefinitions.
---

# CloudWatch RUM

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CloudWatch RUM API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rum-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rum-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rum.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (17)

- `BatchCreateRumMetricDefinitions` — `POST /rummetrics/{AppMonitorName}/metrics`: Specifies the extended metrics and custom metrics that you want a CloudWatch RUM app monitor to…
- `UpdateRumMetricDefinition` — `PATCH /rummetrics/{AppMonitorName}/metrics`: Modifies one existing metric definition for CloudWatch RUM extended metrics.
- `BatchDeleteRumMetricDefinitions` — `DELETE /rummetrics/{AppMonitorName}/metrics#destination&metricDefinitionIds`: Removes the specified metrics from being sent to an extended metrics destination.
- `BatchGetRumMetricDefinitions` — `GET /rummetrics/{AppMonitorName}/metrics#destination`: Retrieves the list of metrics and dimensions that a RUM app monitor is sending to a single…
- `CreateAppMonitor` — `POST /appmonitor`: Creates a Amazon CloudWatch RUM app monitor, which collects telemetry data from your application…
- `GetAppMonitor` — `GET /appmonitor/{Name}`: Retrieves the complete configuration information for one app monitor.
- `DeleteAppMonitor` — `DELETE /appmonitor/{Name}`: Deletes an existing app monitor.
- `UpdateAppMonitor` — `PATCH /appmonitor/{Name}`: Updates the configuration of an existing app monitor.
- `DeleteRumMetricsDestination` — `DELETE /rummetrics/{AppMonitorName}/metricsdestination#destination`: Deletes a destination for CloudWatch RUM extended metrics, so that the specified app monitor stops…
- `GetAppMonitorData` — `POST /appmonitor/{Name}/data`: Retrieves the raw performance events that RUM has collected from your web application, so that you…
- `ListAppMonitors` — `POST /appmonitors`: Returns a list of the Amazon CloudWatch RUM app monitors in the account.
- `ListRumMetricsDestinations` — `GET /rummetrics/{AppMonitorName}/metricsdestination`: Returns a list of destinations that you have created to receive RUM extended metrics, for the…
- `PutRumMetricsDestination` — `POST /rummetrics/{AppMonitorName}/metricsdestination`: Creates or updates a destination to receive extended metrics from CloudWatch RUM.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Displays the tags associated with a CloudWatch RUM resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Assigns one or more tags (key-value pairs) to the specified CloudWatch RUM resource.
- `PutRumEvents` — `POST /appmonitors/{Id}/`: Sends telemetry events about your application performance and user behavior to CloudWatch RUM.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes one or more tags from the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rum-2018-05-10-openapi/`.
