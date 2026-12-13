---
name: apisguru-apis-amazonaws-com-codeguruprofiler-2019-07-18-openapi
description: Call the Amazon CodeGuru Profiler API (version 2019-07-18, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi. Use when a task mentions Amazon CodeGuru Profiler or operations such as GetNotificationConfiguration, AddNotificationChannels, BatchGetFrameMetricData.
---

# Amazon CodeGuru Profiler

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CodeGuru Profiler API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codeguru-profiler.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `GetNotificationConfiguration` — `GET /profilingGroups/{profilingGroupName}/notificationConfiguration`: Get the current configuration for anomaly notifications for a profiling group.
- `AddNotificationChannels` — `POST /profilingGroups/{profilingGroupName}/notificationConfiguration`: Add up to 2 anomaly notifications channels for a profiling group.
- `BatchGetFrameMetricData` — `POST /profilingGroups/{profilingGroupName}/frames/-/metrics`: Returns the time series of values for a requested list of frame metrics from a time period.
- `ConfigureAgent` — `POST /profilingGroups/{profilingGroupName}/configureAgent`: Used by profiler agents to report their current state and to receive remote configuration updates.
- `CreateProfilingGroup` — `POST /profilingGroups#clientToken`: Creates a profiling group.
- `DescribeProfilingGroup` — `GET /profilingGroups/{profilingGroupName}`: Returns a ProfilingGroupDescription object that contains information about the requested profiling…
- `UpdateProfilingGroup` — `PUT /profilingGroups/{profilingGroupName}`: Updates a profiling group.
- `DeleteProfilingGroup` — `DELETE /profilingGroups/{profilingGroupName}`: Deletes a profiling group.
- `GetFindingsReportAccountSummary` — `GET /internal/findingsReports`: Returns a list of FindingsReportSummary objects that contain analysis results for all profiling…
- `GetPolicy` — `GET /profilingGroups/{profilingGroupName}/policy`: Returns the JSON-formatted resource-based policy on a profiling group.
- `GetProfile` — `GET /profilingGroups/{profilingGroupName}/profile`: Gets the aggregated profile of a profiling group for a specified time range.
- `GetRecommendations` — `GET /internal/profilingGroups/{profilingGroupName}/recommendations#endTime&startTime`: Returns a list of Recommendation objects that contain recommendations for a profiling group for a…
- `ListFindingsReports` — `GET /internal/profilingGroups/{profilingGroupName}/findingsReports#endTime&startTime`: List the available reports for a given profiling group and time range.
- `ListProfileTimes` — `GET /profilingGroups/{profilingGroupName}/profileTimes#endTime&period&startTime`: Lists the start times of the available aggregated profiles of a profiling group for an aggregation…
- `ListProfilingGroups` — `GET /profilingGroups`: Returns a list of profiling groups.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns a list of the tags that are assigned to a specified resource.
- `TagResource` — `POST /tags/{resourceArn}`: Use to assign one or more tags to a resource.
- `PostAgentProfile` — `POST /profilingGroups/{profilingGroupName}/agentProfile#Content-Type`: Submits profiling data to an aggregated profile of a profiling group.
- `PutPermission` — `PUT /profilingGroups/{profilingGroupName}/policy/{actionGroup}`: Adds permissions to a profiling group's resource-based policy that are provided using an action…
- `RemoveNotificationChannel` — `DELETE /profilingGroups/{profilingGroupName}/notificationConfiguration/{channelId}`: Remove one anomaly notifications channel for a profiling group.
- `RemovePermission` — `DELETE /profilingGroups/{profilingGroupName}/policy/{actionGroup}#revisionId`: Removes permissions from a profiling group's resource-based policy that are provided using an…
- `SubmitFeedback` — `POST /internal/profilingGroups/{profilingGroupName}/anomalies/{anomalyInstanceId}/feedback`: Sends feedback to CodeGuru Profiler about whether the anomaly detected by the analysis is useful…
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Use to remove one or more tags from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/`.
