---
name: apisguru-apis-traccar-org-5-6-openapi
description: Call the Traccar API (version 5.6, 61 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-traccar.org-5.6-openapi. Use when a task mentions Traccar or operations such as GET /attributes/computed, POST /attributes/computed, PUT /attributes/computed/{id}.
---

# Traccar

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Traccar API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-traccar.org-5.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-traccar.org-5.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://demo.traccar.org/api`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 61 shown)

- `GET /attributes/computed`: Fetch a list of Attributes
- `POST /attributes/computed`: Create an Attribute
- `PUT /attributes/computed/{id}`: Update an Attribute
- `DELETE /attributes/computed/{id}`: Delete an Attribute
- `GET /calendars`: Fetch a list of Calendars
- `POST /calendars`: Create a Calendar
- `PUT /calendars/{id}`: Update a Calendar
- `DELETE /calendars/{id}`: Delete a Calendar
- `GET /commands`: Fetch a list of Saved Commands
- `POST /commands`: Create a Saved Command
- `GET /commands/send`: Fetch a list of Saved Commands supported by Device at the moment
- `POST /commands/send`: Dispatch commands to device
- `GET /commands/types`: Fetch a list of available Commands for the Device or all possible Commands if Device ommited
- `PUT /commands/{id}`: Update a Saved Command
- `DELETE /commands/{id}`: Delete a Saved Command
- `GET /devices`: Fetch a list of Devices
- `POST /devices`: Create a Device
- `PUT /devices/{id}`: Update a Device
- `DELETE /devices/{id}`: Delete a Device
- `PUT /devices/{id}/accumulators`: Update total distance and hours of the Device
- `GET /drivers`: Fetch a list of Drivers
- `POST /drivers`: Create a Driver
- `PUT /drivers/{id}`: Update a Driver
- `DELETE /drivers/{id}`: Delete a Driver
- `GET /events/{id}`

## Verify

Run `bun test` inside `packages/apisguru-apis-traccar.org-5.6-openapi/`.
