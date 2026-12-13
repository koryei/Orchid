---
name: apisguru-apis-amazonaws-com-iot1click-devices-2018-05-14-openapi
description: Call the AWS IoT 1-Click Devices Service API (version 2018-05-14, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi. Use when a task mentions AWS IoT 1-Click Devices Service or operations such as ClaimDevicesByClaimCode, DescribeDevice, FinalizeDeviceClaim.
---

# AWS IoT 1-Click Devices Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT 1-Click Devices Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://devices.iot1click.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `ClaimDevicesByClaimCode` — `PUT /claims/{claimCode}`: Adds device(s) to your account (i.e., claim one or more devices) if and only if you received a…
- `DescribeDevice` — `GET /devices/{deviceId}`: Given a device ID, returns a DescribeDeviceResponse object describing the details of the device.
- `FinalizeDeviceClaim` — `PUT /devices/{deviceId}/finalize-claim`: Given a device ID, finalizes the claim request for the associated device.
- `GetDeviceMethods` — `GET /devices/{deviceId}/methods`: Given a device ID, returns the invokable methods associated with the device.
- `InvokeDeviceMethod` — `POST /devices/{deviceId}/methods`: Given a device ID, issues a request to invoke a named device method (with possible parameters).
- `InitiateDeviceClaim` — `PUT /devices/{deviceId}/initiate-claim`: Given a device ID, initiates a claim request for the associated device.
- `ListDeviceEvents` — `GET /devices/{deviceId}/events#fromTimeStamp&toTimeStamp`: Using a device ID, returns a DeviceEventsResponse object containing an array of events for the…
- `ListDevices` — `GET /devices`: Lists the 1-Click compatible devices associated with your AWS account.
- `ListTagsForResource` — `GET /tags/{resource-arn}`: Lists the tags associated with the specified resource ARN.
- `TagResource` — `POST /tags/{resource-arn}`: Adds or updates the tags associated with the resource ARN.
- `UnclaimDevice` — `PUT /devices/{deviceId}/unclaim`: Disassociates a device from your AWS account using its device ID.
- `UntagResource` — `DELETE /tags/{resource-arn}#tagKeys`: Using tag keys, deletes the tags (key/value pairs) associated with the specified resource ARN.
- `UpdateDeviceState` — `PUT /devices/{deviceId}/state`: Using a Boolean value (true or false), this operation enables or disables the device given a…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi/`.
