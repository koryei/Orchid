---
name: apisguru-apis-azure-com-storageimportexport-2016-11-01-swagger
description: Call the StorageImportExport API (version 2016-11-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storageimportexport-2016-11-01-swagger. Use when a task mentions StorageImportExport or operations such as LocationsList, LocationsGet, OperationsList.
---

# StorageImportExport

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageImportExport API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storageimportexport-2016-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storageimportexport-2016-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `LocationsList` — `GET /providers/Microsoft.ImportExport/locations`: Returns a list of locations to which you can ship the disks associated with an import or export job.
- `LocationsGet` — `GET /providers/Microsoft.ImportExport/locations/{locationName}`: Returns the details about a location to which you can ship the disks associated with an import or…
- `OperationsList` — `GET /providers/Microsoft.ImportExport/operations`: Returns the list of operations supported by the import/export resource provider.
- `JobsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ImportExport/jobs`: Returns all active and completed jobs in a subscription.
- `JobsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs`: Returns all active and completed jobs in a resource group.
- `JobsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}`: Gets information about an existing job.
- `JobsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}`: Creates a new job or updates an existing job in the specified subscription.
- `JobsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}`: Deletes an existing job.
- `JobsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}`: Updates specific properties of a job.
- `BitLockerKeysList` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}/listBitLockerKeys`: Returns the BitLocker Keys for all drives in the specified job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storageimportexport-2016-11-01-swagger/`.
