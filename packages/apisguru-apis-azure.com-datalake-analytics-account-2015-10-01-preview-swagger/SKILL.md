---
name: apisguru-apis-azure-com-datalake-analytics-account-2015-10-08429
description: Call the DataLakeAnalyticsAccountManagementClient API (version 2015-10-01-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-analytics-account-2015-10-01-preview-swagger. Use when a task mentions DataLakeAnalyticsAccountManagementClient or operations such as AccountList, AccountListByResourceGroup, AccountGet.
---

# DataLakeAnalyticsAccountManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeAnalyticsAccountManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-analytics-account-2015-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-analytics-account-2015-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `AccountList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts`: Gets the first page of Data Lake Analytics accounts, if any, within the current subscription.
- `AccountListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts`: Gets the first page of Data Lake Analytics accounts, if any, within a specific resource group.
- `AccountGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}`: Gets details of the specified Data Lake Analytics account.
- `AccountDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}`: Begins the delete process for the Data Lake Analytics account object specified by the account name.
- `AccountListDataLakeStoreAccounts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/DataLakeStoreAccounts/`: Gets the first page of Data Lake Store accounts linked to the specified Data Lake Analytics account.
- `AccountGetDataLakeStoreAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`: Gets the specified Data Lake Store account details in the specified Data Lake Analytics account.
- `AccountAddDataLakeStoreAccount` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`: Updates the specified Data Lake Analytics account to include the additional Data Lake Store account.
- `AccountDeleteDataLakeStoreAccount` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`: Updates the Data Lake Analytics account specified to remove the specified Data Lake Store account.
- `AccountListStorageAccounts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/`: Gets the first page of Azure Storage accounts, if any, linked to the specified Data Lake Analytics…
- `AccountGetStorageAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}`: Gets the specified Azure Storage account linked to the given Data Lake Analytics account.
- `AccountAddStorageAccount` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}`: Updates the specified Data Lake Analytics account to add an Azure Storage account.
- `AccountDeleteStorageAccount` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}`: Updates the specified Data Lake Analytics account to remove an Azure Storage account.
- `AccountUpdateStorageAccount` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}`: Updates the Data Lake Analytics account to replace Azure Storage blob account details, such as the…
- `AccountListStorageContainers` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}/Containers`: Lists the Azure Storage containers, if any, associated with the specified Data Lake Analytics and…
- `AccountGetStorageContainer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}/Containers/{containerName}`: Gets the specified Azure Storage container associated with the given Data Lake Analytics and Azure…
- `AccountListSasTokens` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/StorageAccounts/{storageAccountName}/Containers/{containerName}/listSasTokens`: Gets the SAS token associated with the specified Data Lake Analytics and Azure Storage account and…
- `AccountCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{name}`: Creates the specified Data Lake Analytics account.
- `AccountUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{name}`: Updates the Data Lake Analytics account object specified by the accountName with the contents of…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-analytics-account-2015-10-01-preview-swagger/`.
