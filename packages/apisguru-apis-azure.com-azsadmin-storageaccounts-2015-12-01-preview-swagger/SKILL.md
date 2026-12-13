---
name: apisguru-apis-azure-com-azsadmin-storageaccounts-2015-12-0-963ef
description: Call the StorageManagementClient API (version 2015-12-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-storageaccounts-2015-12-01-preview-swagger. Use when a task mentions StorageManagementClient or operations such as StorageAccountsList, StorageAccountsGet, StorageAccountsUndelete.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-storageaccounts-2015-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-storageaccounts-2015-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `StorageAccountsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/storageaccounts`: Returns a list of storage accounts.
- `StorageAccountsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/storageaccounts/{accountId}`: Returns the requested storage account.
- `StorageAccountsUndelete` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/storageaccounts/{accountId}`: Undelete a deleted storage account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-storageaccounts-2015-12-01-preview-swagger/`.
