---
name: apisguru-apis-azure-com-security-devicesecuritygroups-2019-2b6d2
description: Call the Security Center API (version 2019-08-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-devicesecuritygroups-2019-08-01-swagger. Use when a task mentions Security Center or operations such as DeviceSecurityGroupsList, DeviceSecurityGroupsGet, DeviceSecurityGroupsCreateOrUpdate.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-devicesecuritygroups-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-devicesecuritygroups-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DeviceSecurityGroupsList` — `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups`: Use this method get the list of device security groups for the specified IoT Hub resource.
- `DeviceSecurityGroupsGet` — `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`: Use this method to get the device security group for the specified IoT Hub resource.
- `DeviceSecurityGroupsCreateOrUpdate` — `PUT /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`: Use this method to creates or updates the device security group on a specified IoT Hub resource.
- `DeviceSecurityGroupsDelete` — `DELETE /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`: User this method to deletes the device security group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-devicesecuritygroups-2019-08-01-swagger/`.
