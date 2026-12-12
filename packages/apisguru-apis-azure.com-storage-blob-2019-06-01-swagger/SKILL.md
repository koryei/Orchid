---
name: apisguru-apis-azure-com-storage-blob-2019-06-01-swagger
description: Call the StorageManagementClient API (version 2019-06-01, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-blob-2019-06-01-swagger. Use when a task mentions StorageManagementClient or operations such as BlobServicesList, BlobContainersList, BlobContainersGet.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-blob-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-blob-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `BlobServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices`: List blob services of storage account.
- `BlobContainersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers`: Lists all containers and does not support a prefix like data plane.
- `BlobContainersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}`: Gets properties of a specified container.
- `BlobContainersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}`: Creates a new container under the specified account as described by request body.
- `BlobContainersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}`: Deletes specified container under its account.
- `BlobContainersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}`: Updates container properties as specified in request body.
- `BlobContainersClearLegalHold` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/clearLegalHold`: Clears legal hold tags.
- `BlobContainersExtendImmutabilityPolicy` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/immutabilityPolicies/default/extend`: Extends the immutabilityPeriodSinceCreationInDays of a locked immutabilityPolicy.
- `BlobContainersLockImmutabilityPolicy` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/immutabilityPolicies/default/lock`: Sets the ImmutabilityPolicy to Locked state.
- `BlobContainersGetImmutabilityPolicy` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/immutabilityPolicies/{immutabilityPolicyName}`: Gets the existing immutability policy along with the corresponding ETag in response headers and…
- `BlobContainersCreateOrUpdateImmutabilityPolicy` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/immutabilityPolicies/{immutabilityPolicyName}`: Creates or updates an unlocked immutability policy.
- `BlobContainersDeleteImmutabilityPolicy` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/immutabilityPolicies/{immutabilityPolicyName}`: Aborts an unlocked immutability policy.
- `BlobContainersLease` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/lease`: The Lease Container operation establishes and manages a lock on a container for delete operations.
- `BlobContainersSetLegalHold` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/default/containers/{containerName}/setLegalHold`: Sets legal hold tags.
- `BlobServicesGetServiceProperties` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/{BlobServicesName}`: Gets the properties of a storage account’s Blob service, including properties for Storage…
- `BlobServicesSetServiceProperties` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/blobServices/{BlobServicesName}`: Sets the properties of a storage account’s Blob service, including properties for Storage…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-blob-2019-06-01-swagger/`.
