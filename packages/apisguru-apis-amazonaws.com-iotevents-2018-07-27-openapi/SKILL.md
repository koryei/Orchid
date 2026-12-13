---
name: apisguru-apis-amazonaws-com-iotevents-2018-07-27-openapi
description: Call the AWS IoT Events API (version 2018-07-27, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotevents-2018-07-27-openapi. Use when a task mentions AWS IoT Events or operations such as ListAlarmModels, CreateAlarmModel, ListDetectorModels.
---

# AWS IoT Events

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Events API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotevents-2018-07-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotevents-2018-07-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iotevents.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 26 shown)

- `ListAlarmModels` — `GET /alarm-models`: Lists the alarm models that you created.
- `CreateAlarmModel` — `POST /alarm-models`: Creates an alarm model to monitor an AWS IoT Events input attribute.
- `ListDetectorModels` — `GET /detector-models`: Lists the detector models you have created.
- `CreateDetectorModel` — `POST /detector-models`: Creates a detector model.
- `ListInputs` — `GET /inputs`: Lists the inputs you have created.
- `CreateInput` — `POST /inputs`: Creates an input.
- `DescribeAlarmModel` — `GET /alarm-models/{alarmModelName}`: Retrieves information about an alarm model.
- `UpdateAlarmModel` — `POST /alarm-models/{alarmModelName}`: Updates an alarm model.
- `DeleteAlarmModel` — `DELETE /alarm-models/{alarmModelName}`: Deletes an alarm model.
- `DescribeDetectorModel` — `GET /detector-models/{detectorModelName}`: Describes a detector model.
- `UpdateDetectorModel` — `POST /detector-models/{detectorModelName}`: Updates a detector model.
- `DeleteDetectorModel` — `DELETE /detector-models/{detectorModelName}`: Deletes a detector model.
- `DescribeInput` — `GET /inputs/{inputName}`: Describes an input.
- `UpdateInput` — `PUT /inputs/{inputName}`: Updates an input.
- `DeleteInput` — `DELETE /inputs/{inputName}`: Deletes an input.
- `DescribeDetectorModelAnalysis` — `GET /analysis/detector-models/{analysisId}`: Retrieves runtime information about a detector model analysis.
- `DescribeLoggingOptions` — `GET /logging`: Retrieves the current settings of the AWS IoT Events logging options.
- `PutLoggingOptions` — `PUT /logging`: Sets or updates the AWS IoT Events logging options.
- `GetDetectorModelAnalysisResults` — `GET /analysis/detector-models/{analysisId}/results`: Retrieves one or more analysis results of the detector model.
- `ListAlarmModelVersions` — `GET /alarm-models/{alarmModelName}/versions`: Lists all the versions of an alarm model.
- `ListDetectorModelVersions` — `GET /detector-models/{detectorModelName}/versions`: Lists all the versions of a detector model.
- `ListInputRoutings` — `POST /input-routings`: Lists one or more input routings.
- `ListTagsForResource` — `GET /tags#resourceArn`: Lists the tags (metadata) you have assigned to the resource.
- `TagResource` — `POST /tags#resourceArn`: Adds to or modifies the tags of the given resource.
- `StartDetectorModelAnalysis` — `POST /analysis/detector-models/`: Performs an analysis of your detector model.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotevents-2018-07-27-openapi/`.
