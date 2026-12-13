---
name: apisguru-apis-azure-com-cost-management-costmanagement-201-2b7cc
description: Call the CostManagementClient API (version 2018-08-31, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger. Use when a task mentions CostManagementClient or operations such as QueryUsageByDepartment, DimensionsListByDepartment, QueryUsageByEnrollmentAccount.
---

# CostManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CostManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `QueryUsageByDepartment` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Query`: Query the usage data for department.
- `DimensionsListByDepartment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by Department Id.
- `QueryUsageByEnrollmentAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Query`: Query the usage data for an enrollment account.
- `DimensionsListByEnrollmentAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by Enrollment Account Id.
- `QueryUsageByBillingAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query`: Query the usage data for billing account.
- `DimensionsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by billingAccount Id.
- `OperationsList` — `GET /providers/Microsoft.CostManagement/operations`: Lists all of the available consumption REST API operations.
- `QueryUsageByManagmentGroup` — `POST /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/Query`: Lists the usage data for management group.
- `DimensionsListByManagementGroup` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by managementGroup Id.
- `QueryUsageBySubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query`: Query the usage data for subscriptionId.
- `DimensionsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by subscription Id.
- `DimensionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by resource group Id.
- `QueryUsageByResourceGroup` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query`: Query the usage data for subscriptionId and resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger/`.
