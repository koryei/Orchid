---
name: apisguru-apis-azure-com-cost-management-costmanagement-201-66a6c
description: Call the CostManagementClient API (version 2019-03-01-preview, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cost-management-costmanagement-2019-03-01-preview-swagger. Use when a task mentions CostManagementClient or operations such as ForecastUsageByDepartment, QueryUsageByDepartment, DimensionsListByDepartment.
---

# CostManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CostManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 35 shown)

- `ForecastUsageByDepartment` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Forecast`: Forecast the usage data for department.
- `QueryUsageByDepartment` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Query`: Query the usage data for department.
- `DimensionsListByDepartment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by Department Id.
- `ForecastUsageByEnrollmentAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Forecast`: Forecast the usage data for an enrollment account.
- `QueryUsageByEnrollmentAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Query`: Query the usage data for an enrollment account.
- `DimensionsListByEnrollmentAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by Enrollment Account Id.
- `ForecastUsageByBillingAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Forecast`: Forecast the usage data for billing account.
- `QueryUsageByBillingAccount` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query`: Query the usage data for billing account.
- `DimensionsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by billingAccount Id.
- `ShowbackRulesList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/showbackRules`: Get list all Showback Rules.
- `ShowbackRuleGetBillingAccountId` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/showbackRules/{ruleName}`: Gets the showback rule by rule name.
- `ShowbackRuleCreateUpdateRule` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/showbackRules/{ruleName}`: Create/Update showback rule for billing account.
- `CloudConnectorList` — `GET /providers/Microsoft.CostManagement/cloudConnectors`: List all cloud connector definitions
- `CloudConnectorGet` — `GET /providers/Microsoft.CostManagement/cloudConnectors/{connectorName}`: Get a cloud connector definition
- `CloudConnectorCreateOrUpdate` — `PUT /providers/Microsoft.CostManagement/cloudConnectors/{connectorName}`: Create or update a cloud connector definition
- `CloudConnectorDelete` — `DELETE /providers/Microsoft.CostManagement/cloudConnectors/{connectorName}`: Delete a cloud connector definition
- `CloudConnectorUpdate` — `PATCH /providers/Microsoft.CostManagement/cloudConnectors/{connectorName}`: Update a cloud connector definition
- `ExternalBillingAccountList` — `GET /providers/Microsoft.CostManagement/externalBillingAccounts`: List all ExternalBillingAccount definitions
- `ExternalBillingAccountGet` — `GET /providers/Microsoft.CostManagement/externalBillingAccounts/{externalBillingAccountName}`: Get a ExternalBillingAccount definition
- `ForecastUsageByExternalBillingAccount` — `POST /providers/Microsoft.CostManagement/externalBillingAccounts/{externalBillingAccountName}/Forecast`: Forecast the usage data for external billing account.
- `ExternalSubscriptionListByExternalBillingAccount` — `GET /providers/Microsoft.CostManagement/externalBillingAccounts/{externalBillingAccountName}/externalSubscriptions`: List all ExternalSubscriptions by ExternalBillingAccount definitions
- `ExternalSubscriptionList` — `GET /providers/Microsoft.CostManagement/externalSubscriptions`: List all ExternalSubscription definitions
- `ExternalSubscriptionGet` — `GET /providers/Microsoft.CostManagement/externalSubscriptions/{externalSubscriptionName}`: Get an ExternalSubscription definition
- `OperationsList` — `GET /providers/Microsoft.CostManagement/operations`: Lists all of the available consumption REST API operations.
- `ForecastUsageByManagementGroup` — `POST /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/Forecast`: Lists the usage data for management group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-03-01-preview-swagger/`.
