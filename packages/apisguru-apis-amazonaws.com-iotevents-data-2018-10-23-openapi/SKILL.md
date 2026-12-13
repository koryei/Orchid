---
name: apisguru-apis-amazonaws-com-iotevents-data-2018-10-23-openapi
description: Call the AWS IoT Events Data API (version 2018-10-23, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotevents-data-2018-10-23-openapi. Use when a task mentions AWS IoT Events Data or operations such as BatchAcknowledgeAlarm, BatchDeleteDetector, BatchDisableAlarm.
---

# AWS IoT Events Data

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Events Data API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotevents-data-2018-10-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotevents-data-2018-10-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://data.iotevents.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `BatchAcknowledgeAlarm` — `POST /alarms/acknowledge`: Acknowledges one or more alarms.
- `BatchDeleteDetector` — `POST /detectors/delete`: Deletes one or more detectors that were created.
- `BatchDisableAlarm` — `POST /alarms/disable`: Disables one or more alarms.
- `BatchEnableAlarm` — `POST /alarms/enable`: Enables one or more alarms.
- `BatchPutMessage` — `POST /inputs/messages`: Sends a set of messages to the IoT Events system.
- `BatchResetAlarm` — `POST /alarms/reset`: Resets one or more alarms.
- `BatchSnoozeAlarm` — `POST /alarms/snooze`: Changes one or more alarms to the snooze mode.
- `BatchUpdateDetector` — `POST /detectors`: Updates the state, variable values, and timer settings of one or more detectors (instances) of a…
- `DescribeAlarm` — `GET /alarms/{alarmModelName}/keyValues/`: Retrieves information about an alarm.
- `DescribeDetector` — `GET /detectors/{detectorModelName}/keyValues/`: Returns information about the specified detector (instance).
- `ListAlarms` — `GET /alarms/{alarmModelName}`: Lists one or more alarms.
- `ListDetectors` — `GET /detectors/{detectorModelName}`: Lists detectors (the instances of a detector model).

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotevents-data-2018-10-23-openapi/`.
