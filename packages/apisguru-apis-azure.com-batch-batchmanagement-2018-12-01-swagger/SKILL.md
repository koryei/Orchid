---
name: apisguru-apis-azure-com-batch-batchmanagement-2018-12-01-swagger
description: Call the BatchManagement API (version 2018-12-01, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger. Use when a task mentions BatchManagement or operations such as OperationsList, BatchAccountList, LocationCheckNameAvailability.
---

# BatchManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BatchManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 35 shown)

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
- `ApplicationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}`: Gets information about the specified application.
- `ApplicationCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}`: Adds an application to the specified Batch account.
- `ApplicationDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}`: Deletes an application.
- `ApplicationUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}`: Updates settings for the specified application.
- `ApplicationPackageList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions`: Lists all of the application packages in the specified application.
- `ApplicationPackageGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}`: Gets information about the specified application package.
- `ApplicationPackageCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}`: Creates an application package record.
- `ApplicationPackageDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}`: Deletes an application package record and its associated binary file.
- `ApplicationPackageActivate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications/{applicationName}/versions/{versionName}/activate`: Activates the specified application package.
- `CertificateListByBatchAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates`: Lists all of the certificates in the specified account.
- `CertificateGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Gets information about the specified certificate.
- `CertificateCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Creates a new certificate inside the specified account.
- `CertificateDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Deletes the specified certificate.
- `CertificateUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Updates the properties of an existing certificate.
- `CertificateCancelDeletion` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}/cancelDelete`: Cancels a failed deletion of a certificate from the specified account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger/`.
