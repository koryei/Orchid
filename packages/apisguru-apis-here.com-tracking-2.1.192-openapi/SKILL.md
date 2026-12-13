---
name: apisguru-apis-here-com-tracking-2-1-192-openapi
description: Call the HERE Tracking API (version 2.1.192, 216 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-here.com-tracking-2.1.192-openapi. Use when a task mentions HERE Tracking or operations such as GET /aliases/v2, GET /aliases/v2/health, GET /aliases/v2/trackingId.
---

# HERE Tracking

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HERE Tracking API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-here.com-tracking-2.1.192-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-here.com-tracking-2.1.192-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tracking.api.here.com/`.
4. Authentication: HTTP Bearer (`Bearer`), HTTP Oauth (`signedRequest`).

## Operations (25 of 216 shown)

- `GET /aliases/v2`: Gets all aliases
- `GET /aliases/v2/health`: Gets service health
- `GET /aliases/v2/trackingId`: Gets the tracking ID associated with an alias
- `GET /aliases/v2/version`: Gets service version
- `GET /aliases/v2/{trackingId}`: Gets all aliases of a device
- `DELETE /aliases/v2/{trackingId}`: Deletes all aliases of a device
- `PUT /aliases/v2/{trackingId}/batch`: Creates multiple aliases for a device
- `GET /aliases/v2/{trackingId}/{type}`: Gets all aliases of a specified type for a device
- `DELETE /aliases/v2/{trackingId}/{type}`: Deletes all aliases of a specified type for a device
- `PUT /aliases/v2/{trackingId}/{type}/{externalId}`: Creates an alias
- `DELETE /aliases/v2/{trackingId}/{type}/{externalId}`: Deletes an alias
- `PUT /associations/v3/devices/batchUpdate`: Updates rules associations for devices
- `POST /associations/v3/devices/{trackingId}/batchCreate`: Associates rules with a device
- `POST /associations/v3/devices/{trackingId}/batchDelete`: Disassociates rules from a device
- `GET /associations/v3/geofences/{geofenceId}`: Gets all devices associated with a geofence
- `GET /associations/v3/health`: Gets service health
- `GET /associations/v3/rules/{ruleId}`: Gets all devices associated with a rule
- `GET /associations/v3/sensors/{sensorRuleId}`: Gets all devices associated with a sensor rule
- `GET /associations/v3/version`: Gets service version
- `GET /associations/v3/{trackingId}/geofences`: Gets geofences associated with a device
- `PUT /associations/v3/{trackingId}/geofences/{geofenceId}`: Associates a device to a geofence
- `DELETE /associations/v3/{trackingId}/geofences/{geofenceId}`: Disassociates a device and a geofence
- `GET /associations/v3/{trackingId}/rules`: Gets rules associated with a device
- `PUT /associations/v3/{trackingId}/rules/{ruleId}`: Associates a device to a rule
- `DELETE /associations/v3/{trackingId}/rules/{ruleId}`: Disassociates a device and a rule

## Verify

Run `bun test` inside `packages/apisguru-apis-here.com-tracking-2.1.192-openapi/`.
