---
name: apisguru-apis-azure-com-azsadmin-updateruns-2016-05-01-swagger
description: Call the UpdateAdminClient API (version 2016-05-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-updateruns-2016-05-01-swagger. Use when a task mentions UpdateAdminClient or operations such as UpdateRunsListTopLevel, UpdateRunsGetTopLevel, UpdateRunsList.
---

# UpdateAdminClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the UpdateAdminClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-updateruns-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-updateruns-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `UpdateRunsListTopLevel` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updateRuns`: Get the list of update runs.
- `UpdateRunsGetTopLevel` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updateRuns/{runName}`: Get an instance of update run using the ID.
- `UpdateRunsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns`: Get the list of update runs.
- `UpdateRunsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns/{runName}`: Get an instance of update run using the ID.
- `UpdateRunsRerun` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Update.Admin/updateLocations/{updateLocation}/updates/{updateName}/updateRuns/{runName}/rerun`: Resume a failed update.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-updateruns-2016-05-01-swagger/`.
