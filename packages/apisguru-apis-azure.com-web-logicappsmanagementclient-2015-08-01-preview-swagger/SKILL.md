---
name: apisguru-apis-azure-com-web-logicappsmanagementclient-2015-c904e
description: Call the LogicAppsManagementClient API (version 2015-08-01-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-logicappsmanagementclient-2015-08-01-preview-swagger. Use when a task mentions LogicAppsManagementClient or operations such as ManagedApisList, ManagedApisGet, ConnectionsList.
---

# LogicAppsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LogicAppsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-logicappsmanagementclient-2015-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-logicappsmanagementclient-2015-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `ManagedApisList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis`: List managed Apis
- `ManagedApisGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis/{apiName}`: Get managed API
- `ConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections`: Get Connections
- `ConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Gets a connection.
- `ConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Creates or updates a connection.
- `ConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}`: Deletes a connection.
- `ConnectionsConfirmConsentCode` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/confirmConsentCode`: Confirms consent code of a connection.
- `ConnectionsListConnectionKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConnectionKeys`: Lists connection keys.
- `ConnectionsListConsentLinks` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks`: Lists consent links of a connection.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-logicappsmanagementclient-2015-08-01-preview-swagger/`.
