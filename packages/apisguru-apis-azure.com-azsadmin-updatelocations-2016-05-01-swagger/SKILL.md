---
name: apisguru-apis-azure-com-azsadmin-updatelocations-2016-05-0-bb503
description: Call the UpdateAdminClient API (version 2016-05-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-updatelocations-2016-05-01-swagger. Use when a task mentions UpdateAdminClient or operations such as UpdateLocationsList, UpdateLocationsGet.
---

# UpdateAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the UpdateAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-updatelocations-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-updatelocations-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `UpdateLocationsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/`: Get the list of update locations.
- `UpdateLocationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}`: Get an update location based on name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-updatelocations-2016-05-01-swagger/`.
