---
name: apisguru-apis-azure-com-batch-batchmanagement-2017-09-01-swagger
description: Call the BatchManagement API (version 2017-09-01, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger. Use when a task mentions BatchManagement or operations such as OperationsList, BatchAccountList, LocationCheckNameAvailability.
---

# BatchManagement

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the BatchManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the Azure Batch accounts in my subscription" or "in resource group X" (`batchAccountList`, `batchAccountListByResourceGroup`).
- "Create, read, update or delete a Batch account" (`batchAccountCreate`, `batchAccountGet`, `batchAccountUpdate`, `batchAccountDelete`).
- "Check whether the name `mybatchaccount` is free in region `japaneast`" (`locationCheckNameAvailability`).
- "How many Batch accounts can I still create in this region?" (`locationGetQuotas`).
- "Show the pools of account X", "create a pool", "resize a pool", "stop a pool resize" or "turn off autoscale for a pool" (`poolListByBatchAccount`, `poolCreate`, `poolUpdate`, `poolStopResize`, `poolDisableAutoScale`).
- "List, add, update or delete an application" and "activate an application package" (`applicationList`, `applicationCreate`, `applicationUpdate`, `applicationDelete`, `applicationPackageActivate`).
- "List, create, update or delete a certificate", or "cancel the failed deletion of a certificate" (`certificateListByBatchAccount`, `certificateCreate`, `certificateUpdate`, `certificateDelete`, `certificateCancelDeletion`).
- "Get or regenerate the keys of Batch account X", or "sync the auto-storage keys" (`batchAccountGetKeys`, `batchAccountRegenerateKey`, `batchAccountSynchronizeAutoStorageKeys`).
- "What operations does the Microsoft.Batch provider offer?" (`operationsList`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one typed method per operation (operation id `Pool_Get` becomes `poolGet`). `createClient(options)` is a shortcut for `new OrchidClient(options)`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, named in snake case after the operation id (`Pool_Get` becomes `pool_get`). `MCP_SERVER` wraps them, and `createMcpServer(client)` builds a server over your own client.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`). Pass an Azure Active Directory access token as `accessToken`, or supply a `refreshToken` callback that returns a fresh one.

Example SDK call:

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger";

const client = createClient({ accessToken: "azure-ad-access-token" });
const keys = await client.batchAccountGetKeys({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "my-resource-group",
  accountName: "mybatchaccount",
});
```

## Operations (34 of 34)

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
- `CertificateListByBatchAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates`: Lists all of the certificates in the specified account.
- `CertificateGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Gets information about the specified certificate.
- `CertificateCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Creates a new certificate inside the specified account.
- `CertificateDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Deletes the specified certificate.
- `CertificateUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}`: Updates the properties of an existing certificate.
- `CertificateCancelDeletion` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/certificates/{certificateName}/cancelDelete`: Cancels a failed deletion of a certificate from the specified account.
- `BatchAccountGetKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/listKeys`: Gets the account keys for the specified Batch account.
- `PoolListByBatchAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools`: Lists all of the pools in the specified account.
- `PoolGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}`: Gets information about the specified pool.
- `PoolCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}`: Creates a new pool inside the specified account.
- `PoolDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}`: Deletes the specified pool.
- `PoolUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}`: Updates the properties of an existing pool.
- `PoolDisableAutoScale` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/disableAutoScale`: Disables automatic scaling for a pool.
- `PoolStopResize` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/pools/{poolName}/stopResize`: Stops an ongoing resize operation on the pool.
- `BatchAccountRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/regenerateKeys`: Regenerates the specified account key for the Batch account.
- `BatchAccountSynchronizeAutoStorageKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/syncAutoStorageKeys`: Synchronizes access keys for the auto-storage account configured for the specified Batch account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger/`.
