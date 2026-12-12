---
name: apisguru-apis-amazonaws-com-scheduler-2021-06-30-openapi
description: Call the Amazon EventBridge Scheduler API (version 2021-06-30, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-scheduler-2021-06-30-openapi. Use when a task mentions Amazon EventBridge Scheduler or operations such as GetSchedule, UpdateSchedule, CreateSchedule.
---

# Amazon EventBridge Scheduler

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon EventBridge Scheduler API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-scheduler-2021-06-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-scheduler-2021-06-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://scheduler.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `GetSchedule` — `GET /schedules/{Name}`: Retrieves the specified schedule.
- `UpdateSchedule` — `PUT /schedules/{Name}`: Updates the specified schedule.
- `CreateSchedule` — `POST /schedules/{Name}`: Creates the specified schedule.
- `DeleteSchedule` — `DELETE /schedules/{Name}`: Deletes the specified schedule.
- `GetScheduleGroup` — `GET /schedule-groups/{Name}`: Retrieves the specified schedule group.
- `CreateScheduleGroup` — `POST /schedule-groups/{Name}`: Creates the specified schedule group.
- `DeleteScheduleGroup` — `DELETE /schedule-groups/{Name}`: Deletes the specified schedule group.
- `ListScheduleGroups` — `GET /schedule-groups`: Returns a paginated list of your schedule groups.
- `ListSchedules` — `GET /schedules`: Returns a paginated list of your EventBridge Scheduler schedules.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags associated with the Scheduler resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Assigns one or more tags (key-value pairs) to the specified EventBridge Scheduler resource.
- `UntagResource` — `DELETE /tags/{ResourceArn}#TagKeys`: Removes one or more tags from the specified EventBridge Scheduler schedule group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-scheduler-2021-06-30-openapi/`.
