---
name: apisguru-apis-azure-com-storage-file-2019-06-01-swagger
description: Call the StorageManagementClient API (version 2019-06-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-file-2019-06-01-swagger. Use when a task mentions StorageManagementClient or operations such as FileServicesList, FileSharesList, FileSharesGet.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-file-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-file-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `FileServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices`: List all file services in storage accounts
- `FileSharesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares`: Lists all shares.
- `FileSharesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}`: Gets properties of a specified share.
- `FileSharesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}`: Creates a new share under the specified account as described by request body.
- `FileSharesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}`: Deletes specified share under its account.
- `FileSharesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/default/shares/{shareName}`: Updates share properties as specified in request body.
- `FileServicesGetServiceProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}`: Gets the properties of file services in storage accounts, including CORS (Cross-Origin Resource…
- `FileServicesSetServiceProperties` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/fileServices/{FileServicesName}`: Sets the properties of file services in storage accounts, including CORS (Cross-Origin Resource…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-file-2019-06-01-swagger/`.
