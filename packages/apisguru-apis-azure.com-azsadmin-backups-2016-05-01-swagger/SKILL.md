---
name: apisguru-apis-azure-com-azsadmin-backups-2016-05-01-swagger
description: Call the BackupManagementClient API (version 2016-05-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-backups-2016-05-01-swagger. Use when a task mentions BackupManagementClient or operations such as BackupsList, BackupsGet, BackupsRestore.
---

# BackupManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BackupManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-backups-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-backups-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `BackupsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Backup.Admin/backupLocations/{location}/backups`: Returns a list of backups from a location.
- `BackupsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Backup.Admin/backupLocations/{location}/backups/{backup}`: Returns a backup from a location based on name.
- `BackupsRestore` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Backup.Admin/backupLocations/{location}/backups/{backup}/restore`: Restore a backup.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-backups-2016-05-01-swagger/`.
