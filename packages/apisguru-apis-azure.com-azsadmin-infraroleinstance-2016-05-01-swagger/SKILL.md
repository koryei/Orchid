---
name: apisguru-apis-azure-com-azsadmin-infraroleinstance-2016-05-aff26
description: Call the FabricAdminClient API (version 2016-05-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-infraroleinstance-2016-05-01-swagger. Use when a task mentions FabricAdminClient or operations such as InfraRoleInstancesList, InfraRoleInstancesGet, InfraRoleInstancesPowerOff.
---

# FabricAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FabricAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-infraroleinstance-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-infraroleinstance-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `InfraRoleInstancesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances`: Returns a list of all infrastructure role instances at a location.
- `InfraRoleInstancesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances/{infraRoleInstance}`: Return the requested infrastructure role instance.
- `InfraRoleInstancesPowerOff` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances/{infraRoleInstance}/PowerOff`: Power off an infrastructure role instance.
- `InfraRoleInstancesPowerOn` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances/{infraRoleInstance}/PowerOn`: Power on an infrastructure role instance.
- `InfraRoleInstancesReboot` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances/{infraRoleInstance}/Reboot`: Reboot an infrastructure role instance.
- `InfraRoleInstancesShutdown` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoleInstances/{infraRoleInstance}/Shutdown`: Shut down an infrastructure role instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-infraroleinstance-2016-05-01-swagger/`.
