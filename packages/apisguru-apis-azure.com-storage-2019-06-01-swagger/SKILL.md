---
name: apisguru-apis-azure-com-storage-2019-06-01-swagger
description: Call the StorageManagementClient API (version 2019-06-01, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-2019-06-01-swagger. Use when a task mentions StorageManagementClient or operations such as OperationsList, StorageAccountsCheckNameAvailability, UsagesListByLocation.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when a request sounds like one of these. Each line names
the operation that answers it.

- "List the storage accounts in my subscription" → `StorageAccountsList`
  (`storage_accounts_list`).
- "Which storage accounts are in resource group X?" → `StorageAccountsListByResourceGroup`
  (`storage_accounts_list_by_resource_group`).
- "Show me the settings for storage account X" → `StorageAccountsGetProperties`
  (`storage_accounts_get_properties`).
- "Create a storage account", "Change the SKU or tags of a storage account" or
  "Delete a storage account" → `StorageAccountsCreate`, `StorageAccountsUpdate` and
  `StorageAccountsDelete`.
- "Is this storage account name free?" → `StorageAccountsCheckNameAvailability`.
- "How much storage quota has a location used?" → `UsagesListByLocation`.
- "Which storage SKUs can I use?" → `SkusList`.
- "List the access keys of a storage account", "Regenerate a key" or "Revoke
  user delegation keys" → `StorageAccountsListKeys`, `StorageAccountsRegenerateKey` and
  `StorageAccountsRevokeUserDelegationKeys`.
- "Create an account SAS or a service SAS token" → `StorageAccountsListAccountSAS` and
  `StorageAccountsListServiceSAS`.
- "Fail over this storage account" → `StorageAccountsFailover`.
- "Restore blobs in these ranges" → `StorageAccountsRestoreBlobRanges`.
- "Get, set or delete the lifecycle management policy" → `ManagementPoliciesGet`,
  `ManagementPoliciesCreateOrUpdate` and `ManagementPoliciesDelete`.
- "Approve or remove a private endpoint connection", or "which private link
  resources does this account need?" → `PrivateEndpointConnectionsGet`,
  `PrivateEndpointConnectionsPut`, `PrivateEndpointConnectionsDelete` and
  `PrivateLinkResourcesListByStorageAccount`.
- "What operations does the Storage provider expose?" → `OperationsList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the token as `accessToken`; the client sends it as `Authorization: Bearer <token>`.
5. Subscription: pass `subscriptionId` to the constructor so you do not repeat it in every path.

## Operations (24)

- `OperationsList` — `GET /providers/Microsoft.Storage/operations`: Lists all of the available Storage Rest API operations.
- `StorageAccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability`: Checks that the storage account name is valid and is not already in use.
- `UsagesListByLocation` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages`: Gets the current usage count and the limit for the resources of the location under the subscription.
- `SkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus`: Lists the available SKUs supported by Microsoft.Storage for given subscription.
- `StorageAccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts`: Lists all the storage accounts available under the subscription.
- `StorageAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`: Lists all the storage accounts available under the given resource group.
- `StorageAccountsGetProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Returns the properties for the specified storage account including but not limited to name, SKU…
- `StorageAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Asynchronously creates a new storage account with the specified parameters.
- `StorageAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: Deletes a storage account in Microsoft Azure.
- `StorageAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}`: The update operation can be used to update the SKU, encryption, access tier, or tags for a storage…
- `StorageAccountsListAccountSAS` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas`: List SAS credentials of a storage account.
- `StorageAccountsListServiceSAS` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas`: List service SAS credentials of a specific resource.
- `StorageAccountsFailover` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover`: Failover request can be triggered for a storage account in case of availability issues.
- `StorageAccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys`: Lists the access keys or Kerberos keys (if active directory enabled) for the specified storage…
- `ManagementPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Gets the managementpolicy associated with the specified storage account.
- `ManagementPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Sets the managementpolicy to the specified storage account.
- `ManagementPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Deletes the managementpolicy associated with the specified storage account.
- `PrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateEndpointConnections/{privateEndpointConnectionName}`: Gets the specified private endpoint connection associated with the storage account.
- `PrivateEndpointConnectionsPut` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateEndpointConnections/{privateEndpointConnectionName}`: Update the state of specified private endpoint connection associated with the storage account.
- `PrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateEndpointConnections/{privateEndpointConnectionName}`: Deletes the specified private endpoint connection associated with the storage account.
- `PrivateLinkResourcesListByStorageAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateLinkResources`: Gets the private link resources that need to be created for a storage account.
- `StorageAccountsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey`: Regenerates one of the access keys or Kerberos keys for the specified storage account.
- `StorageAccountsRestoreBlobRanges` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/restoreBlobRanges`: Restore blobs in the specified blob ranges
- `StorageAccountsRevokeUserDelegationKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/revokeUserDelegationKeys`: Revoke user delegation keys.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-2019-06-01-swagger/`.
