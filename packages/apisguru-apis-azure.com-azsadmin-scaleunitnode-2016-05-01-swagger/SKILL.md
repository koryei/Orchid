---
name: apisguru-apis-azure-com-azsadmin-scaleunitnode-2016-05-01-5bc9d
description: Call the FabricAdminClient API (version 2016-05-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-scaleunitnode-2016-05-01-swagger. Use when a task mentions FabricAdminClient or operations such as ScaleUnitNodesList, ScaleUnitNodesGet, ScaleUnitNodesPowerOff.
---

# FabricAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FabricAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-scaleunitnode-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-scaleunitnode-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `ScaleUnitNodesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes`: Returns a list of all scale unit nodes in a location.
- `ScaleUnitNodesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}`: Return the requested scale unit node.
- `ScaleUnitNodesPowerOff` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}/PowerOff`: Power off a scale unit node.
- `ScaleUnitNodesPowerOn` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}/PowerOn`: Power on a scale unit node.
- `ScaleUnitNodesRepair` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}/Repair`: Repairs a node of the cluster.
- `ScaleUnitNodesShutdown` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}/Shutdown`: Shutdown a scale unit node.
- `ScaleUnitNodesStartMaintenanceMode` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}/StartMaintenanceMode`: Start maintenance mode for a scale unit node.
- `ScaleUnitNodesStopMaintenanceMode` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes/{scaleUnitNode}/StopMaintenanceMode`: Stop maintenance mode for a scale unit node.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-scaleunitnode-2016-05-01-swagger/`.
