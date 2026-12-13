---
name: apisguru-apis-azure-com-storage-2018-03-01-preview-swagger
description: Call the StorageManagementClient API (version 2018-03-01-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-2018-03-01-preview-swagger. Use when a task mentions StorageManagementClient or operations such as OperationsList, StorageAccountsCheckNameAvailability, UsagesListByLocation.
---

# StorageManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when the request sounds like one of these:

- "List the storage accounts in my subscription" or "in this resource group" → `storageAccountsList`, `storageAccountsListByResourceGroup`.
- "Show me the settings of storage account X" → `storageAccountsGetProperties`.
- "Create a storage account" or "create it if it does not exist" → `storageAccountsCreate`.
- "Change the tier, tags or encryption of this account" → `storageAccountsUpdate`.
- "Delete this storage account" → `storageAccountsDelete`.
- "Is this storage account name free?" → `storageAccountsCheckNameAvailability`.
- "Give me the access keys for this account" → `storageAccountsListKeys`.
- "Rotate key1" or "regenerate the second key" → `storageAccountsRegenerateKey`.
- "Create an account SAS token" or "a service SAS token for this blob" → `storageAccountsListAccountSAS`, `storageAccountsListServiceSAS`.
- "Set up a lifecycle policy" or "delete the lifecycle policy" → `storageAccountsCreateOrUpdateManagementPolicies`, `storageAccountsGetManagementPolicies`, `storageAccountsDeleteManagementPolicies`.
- "How much storage quota am I using?" → `usagesList`, `usagesListByLocation`.
- "Which SKUs can I pick in this subscription?" → `skusList`.
- "What Storage operations does the resource provider expose?" → `operationsList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-2018-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and each operation is a method on `OrchidClient` (built with `createClient`).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-2018-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER.callTool(name, input)` runs one by name.
3. Base URL: `https://management.azure.com`. Pass `accessToken` (an Azure Active Directory bearer token) to the client.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `OperationsList` — `GET /providers/Microsoft.Storage/operations`: Lists all of the available Storage Rest API operations.
- `StorageAccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability`: Checks that the storage account name is valid and is not already in use.
- `UsagesListByLocation` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages`: Gets the current usage count and the limit for the resources of the location under the subscription.
- `SkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus`: Lists the available SKUs supported by Microsoft.Storage for given subscription.
- `StorageAccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts`: Lists all the storage accounts available under the subscription.
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages`: Gets the current usage count and the limit for the resources under the subscription.
- `StorageAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`: Lists all the storage accounts available under the given resource group.
- `StorageAccountsGetProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Returns the properties for the specified storage account, including its name, SKU name, location and account status.
- `StorageAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Asynchronously creates a new storage account with the specified parameters.
- `StorageAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Deletes a storage account in Microsoft Azure.
- `StorageAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: The update operation can be used to update the SKU, encryption, access tier, or tags for a storage account.
- `StorageAccountsListAccountSAS` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas`: List SAS credentials of a storage account.
- `StorageAccountsListServiceSAS` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas`: List service SAS credentials of a specific resource.
- `StorageAccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys`: Lists the access keys for the specified storage account.
- `StorageAccountsGetManagementPolicies` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Gets the data policy rules associated with the specified storage account.
- `StorageAccountsCreateOrUpdateManagementPolicies` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Sets the data policy rules associated with the specified storage account.
- `StorageAccountsDeleteManagementPolicies` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Deletes the data policy rules associated with the specified storage account.
- `StorageAccountsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey`: Regenerates one of the access keys for the specified storage account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-2018-03-01-preview-swagger/`.
