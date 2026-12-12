---
name: apisguru-apis-truesight-local-11-1-00-openapi
description: Call the Hardware Sentry TrueSight Presentation Server REST API API (version 11.1.00, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-truesight.local-11.1.00-openapi. Use when a task mentions Hardware Sentry TrueSight Presentation Server REST API or operations such as collectNow, rediscover, reinitialize.
---

# Hardware Sentry TrueSight Presentation Server REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hardware Sentry TrueSight Presentation Server REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-truesight.local-11.1.00-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-truesight.local-11.1.00-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://truesight.local`.
4. Authentication: API key (`Cookie`).

## Operations (23)

- `collectNow` — `POST /hardware/actions/{deviceId}/collect-now`: Triggers a new collect on a specific device.
- `rediscover` — `POST /hardware/actions/{deviceId}/rediscover`: Triggers a new discovery on a specific device.
- `reinitialize` — `POST /hardware/actions/{deviceId}/reinitialize`: Sends a 'Reinitialize KM' command.
- `remove` — `POST /hardware/actions/{deviceId}/remove`: Removes a specific instance from the monitoring environment.
- `reset` — `POST /hardware/actions/{deviceId}/reset-error-count`: Resets the Error Count parameter.
- `getApplications` — `GET /hardware/applications`: Gets summarized information about all monitored applications.
- `getOneApplication` — `GET /hardware/applications/{applicationId}`: Gets detailed information for a specific application.
- `getDeviceMonitors` — `GET /hardware/device-monitors/{deviceId}`: Gets the Monitors for a specific device.
- `getDevices` — `GET /hardware/devices`: Gets summarized information about all monitored devices.
- `getDevicesSummary` — `GET /hardware/devices-summary`: Gets overall information for all devices.
- `getDevice` — `GET /hardware/devices/{deviceId}`: Gets detailed information about a specific device.
- `getDeviceAgent` — `GET /hardware/devices/{deviceId}/agent`: Gets detailed information about an Agent.
- `getAgentDevices` — `GET /hardware/devices/{deviceId}/agent-devices`: Gets a list of all the devices monitored by an Agent.
- `getDeviceParameterHistory` — `GET /hardware/devices/{deviceId}/parameter-history`: Gets data history for a parameter of a specific device over a given period.
- `getDeviceEnergyUsage` — `GET /hardware/energy-usage/{deviceId}`: Gets the energy usage for a specific device and a given period.
- `getGroups` — `GET /hardware/groups`: Gets all group summaries.
- `getOneGroup` — `GET /hardware/groups/{groupId}`: Gets detailed information about a specific group.
- `updateEnergyCost` — `PUT /hardware/groups/{groupId}`: Updates the values of the energy footprint parameter for a specific group.
- `getHeatingMarginCoverage` — `GET /hardware/heating-margin-devices`: Gets the heating margin values for each monitored device, when available.
- `getHistory` — `GET /hardware/history`: Gets historical data for a specific group, application or service.
- `searchDevices` — `GET /hardware/search-devices`: Searches devices by name, model, manufacturer or serial number.
- `getServices` — `GET /hardware/services`: Gets summarized information about all monitored services.
- `getOneService` — `GET /hardware/services/{serviceId}`: Gets detailed information about a specific service.

## Verify

Run `bun test` inside `packages/apisguru-apis-truesight.local-11.1.00-openapi/`.
