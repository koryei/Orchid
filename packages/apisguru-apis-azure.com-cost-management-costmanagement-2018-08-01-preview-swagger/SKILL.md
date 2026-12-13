---
name: apisguru-apis-azure-com-cost-management-costmanagement-201-ca74e
description: Call the CostManagementClient API (version 2018-08-01-preview, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger. Use when a task mentions CostManagementClient or operations such as AlertsListByDepartment, AlertsGetByDepartment, AlertsUpdateDepartmentsAlertStatus.
---

# CostManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CostManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 55 shown)

- `AlertsListByDepartment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/alerts`: List all alerts for a department.
- `AlertsGetByDepartment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/alerts/{alertId}`: Gets the alert for a department by alert ID.
- `AlertsUpdateDepartmentsAlertStatus` — `PATCH /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/alerts/{alertId}/updateStatus`: Update alerts status for a department.
- `AlertsListByAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/alerts`: List all alerts for an account.
- `AlertsGetByAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/alerts/{alertId}`: Gets the alert for an account by alert ID.
- `AlertsUpdateEnrollmentAccountAlertStatus` — `PATCH /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/alerts/{alertId}/updateStatus`: Update alerts status for an enrollment account.
- `QueryBillingAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query`: Lists the usage data for billing account.
- `AlertsListByEnrollment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/alerts`: List all alerts for an enrollment.
- `AlertsGetByEnrollment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/alerts/{alertId}`: Gets the alert for an enrollment by alert ID.
- `AlertsUpdateBillingAccountAlertStatus` — `PATCH /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/alerts/{alertId}/updateStatus`: Update alerts status for billing account.
- `BillingAccountDimensionsList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by billingAccount Id.
- `ReportsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/reports`: Lists all reports for a billing account.
- `ReportsGetByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/reports/{reportName}`: Gets the report for a billing account by report name.
- `ReportsCreateOrUpdateByBillingAccount` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/reports/{reportName}`: The operation to create or update a report for billingAccount.
- `ReportsDeleteByBillingAccount` — `DELETE /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/reports/{reportName}`: The operation to delete a report for billing account.
- `ReportsExecuteByBillingAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/reports/{reportName}/run`: The operation to execute a report by billing account.
- `ReportsGetExecutionHistoryByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/reports/{reportName}/runHistory`: Gets the execution history of a report for a billing account by report name.
- `ReportsListByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.CostManagement/reports`: Lists all reports for a department.
- `ReportsGetByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.CostManagement/reports/{reportName}`: Gets the report for a department by report name.
- `ReportsCreateOrUpdateByDepartment` — `PUT /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.CostManagement/reports/{reportName}`: The operation to create or update a report for department.
- `ReportsDeleteByDepartment` — `DELETE /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.CostManagement/reports/{reportName}`: The operation to delete a report for department.
- `ReportsExecuteByDepartment` — `POST /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.CostManagement/reports/{reportName}/run`: The operation to execute a report by department.
- `ReportsGetExecutionHistoryByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.CostManagement/reports/{reportName}/runHistory`: Gets the execution history of a report for a department by report name.
- `OperationsList` — `GET /providers/Microsoft.CostManagement/operations`: Lists all of the available cost management REST API operations.
- `AlertsListByManagementGroups` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/alerts`: List all alerts for Management Groups.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger/`.
