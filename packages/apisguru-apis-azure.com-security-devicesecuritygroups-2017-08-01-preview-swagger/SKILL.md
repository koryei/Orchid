---
name: apisguru-apis-azure-com-security-devicesecuritygroups-2017-d4141
description: Call the Security Center API (version 2017-08-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-devicesecuritygroups-2017-08-01-preview-swagger. Use when a task mentions Security Center or operations such as DeviceSecurityGroupsList, DeviceSecurityGroupsGet, DeviceSecurityGroupsCreateOrUpdate.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-devicesecuritygroups-2017-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-devicesecuritygroups-2017-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DeviceSecurityGroupsList` — `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups`: Gets the list of device security groups for the specified IoT hub resource.
- `DeviceSecurityGroupsGet` — `GET /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`: Gets the device security group for the specified IoT hub resource.
- `DeviceSecurityGroupsCreateOrUpdate` — `PUT /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`: Creates or updates the device security group on a specified IoT hub resource.
- `DeviceSecurityGroupsDelete` — `DELETE /{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}`: Deletes the security group

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-devicesecuritygroups-2017-08-01-preview-swagger/`.
