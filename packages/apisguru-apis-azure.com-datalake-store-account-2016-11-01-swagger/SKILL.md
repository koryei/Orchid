---
name: apisguru-apis-azure-com-datalake-store-account-2016-11-01-63f55
description: Call the DataLakeStoreAccountManagementClient API (version 2016-11-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger. Use when a task mentions DataLakeStoreAccountManagementClient or operations such as OperationsList, AccountsList, LocationsGetCapability.
---

# DataLakeStoreAccountManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeStoreAccountManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.DataLakeStore/operations`: Lists all of the available Data Lake Store REST API operations.
- `AccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts`: Lists the Data Lake Store accounts within the subscription.
- `LocationsGetCapability` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/capability`: Gets subscription-level properties and limits for Data Lake Store specified by resource location.
- `AccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/checkNameAvailability`: Checks whether the specified account name is available or taken.
- `LocationsGetUsage` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/locations/{location}/usages`: Gets the current usage count and the limit for the resources of the location under the subscription.
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts`: Lists the Data Lake Store accounts within a specific resource group.
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}`: Gets the specified Data Lake Store account.
- `AccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}`: Creates the specified Data Lake Store account.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}`: Deletes the specified Data Lake Store account.
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}`: Updates the specified Data Lake Store account information.
- `AccountsEnableKeyVault` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/enableKeyVault`: Attempts to enable a user managed Key Vault for encryption of the specified Data Lake Store account.
- `FirewallRulesListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules`: Lists the Data Lake Store firewall rules within the specified Data Lake Store account.
- `FirewallRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}`: Gets the specified Data Lake Store firewall rule.
- `FirewallRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}`: Creates or updates the specified firewall rule.
- `FirewallRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}`: Deletes the specified firewall rule from the specified Data Lake Store account.
- `FirewallRulesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}`: Updates the specified firewall rule.
- `TrustedIdProvidersListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders`: Lists the Data Lake Store trusted identity providers within the specified Data Lake Store account.
- `TrustedIdProvidersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}`: Gets the specified Data Lake Store trusted identity provider.
- `TrustedIdProvidersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}`: Creates or updates the specified trusted identity provider.
- `TrustedIdProvidersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}`: Deletes the specified trusted identity provider from the specified Data Lake Store account
- `TrustedIdProvidersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/trustedIdProviders/{trustedIdProviderName}`: Updates the specified trusted identity provider.
- `VirtualNetworkRulesListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules`: Lists the Data Lake Store virtual network rules within the specified Data Lake Store account.
- `VirtualNetworkRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}`: Gets the specified Data Lake Store virtual network rule.
- `VirtualNetworkRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}`: Creates or updates the specified virtual network rule.
- `VirtualNetworkRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/virtualNetworkRules/{virtualNetworkRuleName}`: Deletes the specified virtual network rule from the specified Data Lake Store account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-store-account-2016-11-01-swagger/`.
