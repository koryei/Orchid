---
name: apisguru-apis-azure-com-consumption-2018-05-31-swagger
description: Call the ConsumptionManagementClient API (version 2018-05-31, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2018-05-31-swagger. Use when a task mentions ConsumptionManagementClient or operations such as UsageDetailsListForBillingPeriodByBillingAccount, UsageDetailsListByBillingAccount, UsageDetailsListForBillingPeriodByDepartment.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2018-05-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2018-05-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `UsageDetailsListForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on billingAccountId for a scope by billing period.
- `UsageDetailsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by billingAccountId for a scope by current billing period.
- `UsageDetailsListForBillingPeriodByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on departmentId for a scope by billing period.
- `UsageDetailsListByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by departmentId for a scope by current billing period.
- `UsageDetailsListForBillingPeriodByEnrollmentAccount` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on enrollmentAccountId for a scope by billing period.
- `UsageDetailsListByEnrollmentAccount` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by enrollmentAccountId for a scope by current billing period.
- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `PriceSheetGetByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`: Get the price sheet for a scope by subscriptionId and billing period.
- `UsageDetailsListByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope by billing period.
- `ForecastsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`: Lists the forecast charges by subscriptionId.
- `PriceSheetGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`: Gets the price sheet for a scope by subscriptionId.
- `UsageDetailsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope by current billing period.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2018-05-31-swagger/`.
