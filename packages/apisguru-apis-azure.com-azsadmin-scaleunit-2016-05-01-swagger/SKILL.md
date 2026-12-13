---
name: apisguru-apis-azure-com-azsadmin-scaleunit-2016-05-01-swagger
description: Call the FabricAdminClient API (version 2016-05-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-scaleunit-2016-05-01-swagger. Use when a task mentions FabricAdminClient or operations such as ScaleUnitsList, ScaleUnitsGet, ScaleUnitsCreateFromJson.
---

# FabricAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FabricAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-scaleunit-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-scaleunit-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ScaleUnitsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits`: Returns a list of all scale units at a location.
- `ScaleUnitsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}`: Returns the requested scale unit.
- `ScaleUnitsCreateFromJson` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/createFromJson`: Add a new scale unit.
- `ScaleUnitsScaleOut` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/scaleOut`: Scales out a scale unit.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-scaleunit-2016-05-01-swagger/`.
