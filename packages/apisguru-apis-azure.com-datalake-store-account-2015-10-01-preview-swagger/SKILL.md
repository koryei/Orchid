---
name: apisguru-apis-azure-com-datalake-store-account-2015-10-01-acef5
description: Call the DataLakeStoreAccountManagementClient API (version 2015-10-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-store-account-2015-10-01-preview-swagger. Use when a task mentions DataLakeStoreAccountManagementClient or operations such as AccountList, AccountListByResourceGroup, AccountGet.
---

# DataLakeStoreAccountManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeStoreAccountManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-store-account-2015-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-store-account-2015-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `AccountList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts`: Lists the Data Lake Store accounts within the subscription.
- `AccountListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts`: Lists the Data Lake Store accounts within a specific resource group.
- `AccountGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}`: Gets the specified Data Lake Store account.
- `AccountDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}`: Deletes the specified Data Lake Store account.
- `AccountEnableKeyVault` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/enableKeyVault`: Attempts to enable a user managed key vault for encryption of the specified Data Lake Store account.
- `AccountListFirewallRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules`: Lists the Data Lake Store firewall rules within the specified Data Lake Store account.
- `AccountGetFirewallRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}`: Gets the specified Data Lake Store firewall rule.
- `AccountDeleteFirewallRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{firewallRuleName}`: Deletes the specified firewall rule from the specified Data Lake Store account
- `AccountCreateOrUpdateFirewallRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{accountName}/firewallRules/{name}`: Creates or updates the specified firewall rule.
- `AccountCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{name}`: Creates the specified Data Lake Store account.
- `AccountUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts/{name}`: Updates the specified Data Lake Store account information.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-store-account-2015-10-01-preview-swagger/`.
