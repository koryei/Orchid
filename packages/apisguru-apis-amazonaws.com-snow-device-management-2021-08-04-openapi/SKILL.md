---
name: apisguru-apis-amazonaws-com-snow-device-management-2021-08-df2fb
description: Call the AWS Snow Device Management API (version 2021-08-04, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-snow-device-management-2021-08-04-openapi. Use when a task mentions AWS Snow Device Management or operations such as CancelTask, CreateTask, DescribeDevice.
---

# AWS Snow Device Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Snow Device Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-snow-device-management-2021-08-04-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-snow-device-management-2021-08-04-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://snow-device-management.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CancelTask` — `POST /task/{taskId}/cancel`: Sends a cancel request for a specified task.
- `CreateTask` — `POST /task`: Instructs one or more devices to start a task, such as unlocking or rebooting.
- `DescribeDevice` — `POST /managed-device/{managedDeviceId}/describe`: Checks device-specific information, such as the device type, software version, IP addresses, and…
- `DescribeDeviceEc2Instances` — `POST /managed-device/{managedDeviceId}/resources/ec2/describe`: Checks the current state of the Amazon EC2 instances.
- `DescribeExecution` — `POST /task/{taskId}/execution/{managedDeviceId}`: Checks the status of a remote task running on one or more target devices.
- `DescribeTask` — `POST /task/{taskId}`: Checks the metadata for a given task on a device.
- `ListDeviceResources` — `GET /managed-device/{managedDeviceId}/resources`: Returns a list of the Amazon Web Services resources available for a device.
- `ListDevices` — `GET /managed-devices`: Returns a list of all devices on your Amazon Web Services account that have Amazon Web Services…
- `ListExecutions` — `GET /executions#taskId`: Returns the status of tasks for one or more target devices.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns a list of tags for a managed device or task.
- `TagResource` — `POST /tags/{resourceArn}`: Adds or replaces tags on a device or task.
- `ListTasks` — `GET /tasks`: Returns a list of tasks that can be filtered by state.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes a tag from a device or task.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-snow-device-management-2021-08-04-openapi/`.
