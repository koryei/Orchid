---
name: apisguru-apis-azure-com-storage-2017-10-01-swagger
description: Call the StorageManagement API (version 2017-10-01, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-2017-10-01-swagger. Use when a task mentions StorageManagement or operations such as OperationsList, StorageAccountsCheckNameAvailability, SkusList.
---

# StorageManagement

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the StorageManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Reach for this package when the request sounds like one of these:

- "List the storage accounts in my subscription." → `storageAccountsList`
- "Which storage accounts are in resource group `rg-prod`?" → `storageAccountsListByResourceGroup`
- "Show me the properties, SKU and location of storage account `mystorageaccount`." → `storageAccountsGetProperties`
- "Is the name `mystorageaccount` free?" → `storageAccountsCheckNameAvailability`
- "Create a new storage account in `eastus`." → `storageAccountsCreate`
- "Change the SKU, access tier, encryption or tags of this account." → `storageAccountsUpdate`
- "Delete storage account `mystorageaccount`." → `storageAccountsDelete`
- "Give me the access keys of this storage account." → `storageAccountsListKeys`
- "Rotate `key1` of this storage account." → `storageAccountsRegenerateKey`
- "Create an account SAS token for this storage account." → `storageAccountsListAccountSas`
- "Create a service SAS token for this blob or container." → `storageAccountsListServiceSas`
- "What storage SKUs are available, and how many storage accounts am I using?" → `skusList` and `usageList`
- "What operations does the Microsoft.Storage provider expose?" → `operationsList`

Do not use it for data-plane work such as uploading a blob; this package covers only the management plane (creating and configuring accounts).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-2017-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-2017-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a bearer token as `accessToken`.

Every operation except `operationsList` needs a `subscriptionId`; account operations also need `resourceGroupName` and `accountName`.

## Operations (14)

- `OperationsList` — `GET /providers/Microsoft.Storage/operations`: Lists all of the available Storage Rest API operations.
- `StorageAccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability`: Checks that the storage account name is valid and is not already in use.
- `SkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus`: Lists the available SKUs supported by Microsoft.Storage for given subscription.
- `StorageAccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts`: Lists all the storage accounts available under the subscription.
- `UsageList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages`: Gets the current usage count and the limit for the resources under the subscription.
- `StorageAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`: Lists all the storage accounts available under the given resource group.
- `StorageAccountsGetProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Returns the properties for the specified storage account including but not limited to name, SKU…
- `StorageAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Asynchronously creates a new storage account with the specified parameters.
- `StorageAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Deletes a storage account in Microsoft Azure.
- `StorageAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: The update operation can be used to update the SKU, encryption, access tier, or tags for a storage…
- `StorageAccountsListAccountSAS` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas`: List SAS credentials of a storage account.
- `StorageAccountsListServiceSAS` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas`: List service SAS credentials of a specific resource.
- `StorageAccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys`: Lists the access keys for the specified storage account.
- `StorageAccountsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey`: Regenerates one of the access keys for the specified storage account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-2017-10-01-swagger/`.
