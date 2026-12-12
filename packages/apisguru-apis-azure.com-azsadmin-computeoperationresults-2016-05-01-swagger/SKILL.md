---
name: apisguru-apis-azure-com-azsadmin-computeoperationresults-2-1cabc
description: Call the FabricAdminClient API (version 2016-05-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-computeoperationresults-2016-05-01-swagger. Use when a task mentions FabricAdminClient or operations such as ComputeOperationResultsList, ComputeOperationResultsGet.
---

# FabricAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FabricAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-computeoperationresults-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-computeoperationresults-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `ComputeOperationResultsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/computeOperationResults`: Returns a list of all compute operation results at a location.
- `ComputeOperationResultsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/computeOperationResults/{operation}`: Returns the status of a compute operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-computeoperationresults-2016-05-01-swagger/`.
