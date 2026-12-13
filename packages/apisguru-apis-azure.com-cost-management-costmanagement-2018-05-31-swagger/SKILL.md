---
name: apisguru-apis-azure-com-cost-management-costmanagement-201-8461b
description: Call the CostManagementClient API (version 2018-05-31, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cost-management-costmanagement-2018-05-31-swagger. Use when a task mentions CostManagementClient or operations such as QueryBillingAccount, BillingAccountDimensionsList, OperationsList.
---

# CostManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CostManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-05-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-05-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `QueryBillingAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query`: Lists the usage data for billing account.
- `BillingAccountDimensionsList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by billingAccount Id.
- `OperationsList` — `GET /providers/Microsoft.CostManagement/operations`: Lists all of the available consumption REST API operations.
- `QuerySubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query`: Lists the usage data for subscriptionId.
- `SubscriptionDimensionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by subscription Id.
- `ReportConfigList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs`: Lists all report configs for a subscription.
- `ReportConfigGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}`: Gets the report config for a subscription by report config name.
- `ReportConfigCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}`: The operation to create or update a report config.
- `ReportConfigDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}`: The operation to delete a report.
- `ResourceGroupDimensionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by resource group Id.
- `ReportConfigListByResourceGroupName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs`: Lists all report configs for a resource group under a subscription.
- `ReportConfigGetByResourceGroupName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}`: Gets the report config for a resource group under a subscription by report config name.
- `ReportConfigCreateOrUpdateByResourceGroupName` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}`: The operation to create or update a report config.
- `ReportConfigDeleteByResourceGroupName` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}`: The operation to delete a report config.
- `QueryResourceGroup` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query`: Lists the usage data for subscriptionId and resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-05-31-swagger/`.
