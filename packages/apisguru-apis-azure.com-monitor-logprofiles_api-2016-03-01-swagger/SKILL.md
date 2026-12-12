---
name: apisguru-apis-azure-com-monitor-logprofiles-api-2016-03-01-279b2
description: Call the MonitorManagementClient API (version 2016-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-logprofilesapi-2016-03-01-swagger. Use when a task mentions MonitorManagementClient or operations such as LogProfilesList, LogProfilesGet, LogProfilesCreateOrUpdate.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-logprofiles_api-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-logprofiles_api-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `LogProfilesList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles`: List the log profiles.
- `LogProfilesGet` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}`: Gets the log profile.
- `LogProfilesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}`: Create or update a log profile in Azure Monitoring REST API.
- `LogProfilesDelete` — `DELETE /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}`: Deletes the log profile.
- `LogProfilesUpdate` — `PATCH /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}`: Updates an existing LogProfilesResource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-logprofiles_api-2016-03-01-swagger/`.
