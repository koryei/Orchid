---
name: apisguru-apis-azure-com-batch-batchmanagement-2017-05-01-swagger
description: Call the BatchManagement API (version 2017-05-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-batch-batchmanagement-2017-05-01-swagger. Use when a task mentions BatchManagement or operations such as OperationsList, BatchAccountList, LocationCheckNameAvailability.
---

# BatchManagement

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the BatchManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers, each tied to a real operation:

- "List the Batch accounts in my subscription" or "which Batch accounts are in this resource group?" → `batchAccountList`, `batchAccountListByResourceGroup`.
- "Show me one Batch account" or "is this Batch account provisioned?" → `batchAccountGet`.
- "Create a Batch account in japaneast" or "delete this Batch account" → `batchAccountCreate`, `batchAccountDelete`.
- "Change the tags or the auto-storage account on a Batch account" → `batchAccountUpdate`.
- "Is the name `myaccount` free in this region?" → `locationCheckNameAvailability`.
- "How many Batch accounts can I still create here?" → `locationGetQuotas`.
- "Give me the keys for this Batch account" or "rotate the secondary key" → `batchAccountGetKeys`, `batchAccountRegenerateKey`.
- "Re-sync the auto-storage keys" → `batchAccountSynchronizeAutoStorageKeys`.
- "List the applications in this account" or "add an application" → `applicationList`, `applicationCreate`.
- "Upload, activate or remove application package version 1.0" → `applicationPackageCreate`, `applicationPackageActivate`, `applicationPackageDelete`.
- "What operations does the Microsoft.Batch provider support?" → `operationsList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batch-batchmanagement-2017-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Each method is named after its operation id in camelCase: `BatchAccount_Get` becomes `client.batchAccountGet`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batch-batchmanagement-2017-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are snake_case, such as `batch_account_get`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a token as `accessToken` in the client options and it is sent as a bearer `Authorization` header.
5. Errors: a failed HTTP status throws `ApiError`, which carries `status` and the parsed `body`. Requests are retried on 429, 502, 503 and 504.

## Operations (21)

- `OperationsList` — `GET /providers/Microsoft.Batch/operations`: Lists available operations for the Microsoft.Batch provider
- `BatchAccountList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts`: Gets information about the Batch accounts associated with the subscription.
- `LocationCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/checkNameAvailability`: Checks whether the Batch account name is available in the specified region.
- `LocationGetQuotas` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas`: Gets the Batch service quotas for the specified subscription at the given location.
- `BatchAccountListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts`: Gets information about the Batch accounts associated with the specified resource group.
- `BatchAccountGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`: Gets information about the specified Batch account.
- `BatchAccountCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`: Creates a new Batch account with the specified parameters.
- `BatchAccountDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`: Deletes the specified Batch account.
- `BatchAccountUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`: Updates the properties of an existing Batch account.
- `ApplicationList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications`: Lists all of the applications in the specified account.
- `ApplicationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}`: Gets information about the specified application.
- `ApplicationCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}`: Adds an application to the specified Batch account.
- `ApplicationDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}`: Deletes an application.
- `ApplicationUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}`: Updates settings for the specified application.
- `ApplicationPackageGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}`: Gets information about the specified application package.
- `ApplicationPackageCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}`: Creates an application package record.
- `ApplicationPackageDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}`: Deletes an application package record and its associated binary file.
- `ApplicationPackageActivate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationId}/versions/{version}/activate`: Activates the specified application package.
- `BatchAccountGetKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys`: Gets the account keys for the specified Batch account.
- `BatchAccountRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/regenerateKeys`: Regenerates the specified account key for the Batch account.
- `BatchAccountSynchronizeAutoStorageKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/syncAutoStorageKeys`: Synchronizes access keys for the auto-storage account configured for the specified Batch account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-batch-batchmanagement-2017-05-01-swagger/`.
