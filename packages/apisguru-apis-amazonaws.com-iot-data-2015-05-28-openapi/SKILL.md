---
name: apisguru-apis-amazonaws-com-iot-data-2015-05-28-openapi
description: Call the AWS IoT Data Plane API (version 2015-05-28, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iot-data-2015-05-28-openapi. Use when a task mentions AWS IoT Data Plane or operations such as GetThingShadow, UpdateThingShadow, DeleteThingShadow.
---

# AWS IoT Data Plane

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Data Plane API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iot-data-2015-05-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iot-data-2015-05-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://data-ats.iot.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (7)

- `GetThingShadow` — `GET /things/{thingName}/shadow`: Gets the shadow for the specified thing.
- `UpdateThingShadow` — `POST /things/{thingName}/shadow`: Updates the shadow for the specified thing.
- `DeleteThingShadow` — `DELETE /things/{thingName}/shadow`: Deletes the shadow for the specified thing.
- `GetRetainedMessage` — `GET /retainedMessage/{topic}`: Gets the details of a single retained message for the specified topic.
- `ListNamedShadowsForThing` — `GET /api/things/shadow/ListNamedShadowsForThing/{thingName}`: Lists the shadows for the specified thing.
- `ListRetainedMessages` — `GET /retainedMessage`: Lists summary information about the retained messages stored for the account.
- `Publish` — `POST /topics/{topic}`: Publishes an MQTT message.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iot-data-2015-05-28-openapi/`.
