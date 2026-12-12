---
name: apisguru-apis-azure-com-datalake-analytics-account-2016-11-9a942
description: Call the DataLakeAnalyticsAccountManagementClient API (version 2016-11-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger. Use when a task mentions DataLakeAnalyticsAccountManagementClient or operations such as OperationsList, AccountsList, LocationsGetCapability.
---

# DataLakeAnalyticsAccountManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeAnalyticsAccountManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 31 shown)

- `OperationsList` — `GET /providers/Microsoft.DataLakeAnalytics/operations`: Lists all of the available Data Lake Analytics REST API operations.
- `AccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts`: Gets the first page of Data Lake Analytics accounts, if any, within the current subscription.
- `LocationsGetCapability` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/locations/{location}/capability`: Gets subscription-level properties and limits for Data Lake Analytics specified by resource…
- `AccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/locations/{location}/checkNameAvailability`: Checks whether the specified account name is available or taken.
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts`: Gets the first page of Data Lake Analytics accounts, if any, within a specific resource group.
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}`: Gets details of the specified Data Lake Analytics account.
- `AccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}`: Creates the specified Data Lake Analytics account.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}`: Begins the delete process for the Data Lake Analytics account object specified by the account name.
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}`: Updates the Data Lake Analytics account object specified by the accountName with the contents of…
- `ComputePoliciesListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/computePolicies`: Lists the Data Lake Analytics compute policies within the specified Data Lake Analytics account.
- `ComputePoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/computePolicies/{computePolicyName}`: Gets the specified Data Lake Analytics compute policy.
- `ComputePoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/computePolicies/{computePolicyName}`: Creates or updates the specified compute policy.
- `ComputePoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/computePolicies/{computePolicyName}`: Deletes the specified compute policy from the specified Data Lake Analytics account
- `ComputePoliciesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/computePolicies/{computePolicyName}`: Updates the specified compute policy.
- `DataLakeStoreAccountsListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/dataLakeStoreAccounts`: Gets the first page of Data Lake Store accounts linked to the specified Data Lake Analytics account.
- `DataLakeStoreAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`: Gets the specified Data Lake Store account details in the specified Data Lake Analytics account.
- `DataLakeStoreAccountsAdd` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`: Updates the specified Data Lake Analytics account to include the additional Data Lake Store account.
- `DataLakeStoreAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`: Updates the Data Lake Analytics account specified to remove the specified Data Lake Store account.
- `FirewallRulesListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/firewallRules`: Lists the Data Lake Analytics firewall rules within the specified Data Lake Analytics account.
- `FirewallRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/firewallRules/{firewallRuleName}`: Gets the specified Data Lake Analytics firewall rule.
- `FirewallRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/firewallRules/{firewallRuleName}`: Creates or updates the specified firewall rule.
- `FirewallRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/firewallRules/{firewallRuleName}`: Deletes the specified firewall rule from the specified Data Lake Analytics account
- `FirewallRulesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/firewallRules/{firewallRuleName}`: Updates the specified firewall rule.
- `StorageAccountsListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/storageAccounts`: Gets the first page of Azure Storage accounts, if any, linked to the specified Data Lake Analytics…
- `StorageAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}/storageAccounts/{storageAccountName}`: Gets the specified Azure Storage account linked to the given Data Lake Analytics account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger/`.
