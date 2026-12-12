---
name: apisguru-apis-azure-com-storage-managementpolicy-2018-03-0-2c051
description: Call the StorageManagementClient API (version 2018-03-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storage-managementpolicy-2018-03-01-preview-swagger. Use when a task mentions StorageManagementClient or operations such as ManagementPoliciesGet, ManagementPoliciesCreateOrUpdate, ManagementPoliciesDelete.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storage-managementpolicy-2018-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storage-managementpolicy-2018-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ManagementPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Gets the data policy rules associated with the specified storage account.
- `ManagementPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Sets the data policy rules associated with the specified storage account.
- `ManagementPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}`: Deletes the data policy rules associated with the specified storage account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storage-managementpolicy-2018-03-01-preview-swagger/`.
