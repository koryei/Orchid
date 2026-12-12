---
name: apisguru-apis-azure-com-consumption-2018-06-30-swagger
description: Call the ConsumptionManagementClient API (version 2018-06-30, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2018-06-30-swagger. Use when a task mentions ConsumptionManagementClient or operations such as BalancesGetForBillingPeriodByBillingAccount, MarketplacesListForBillingPeriodByBillingAccount, UsageDetailsListForBillingPeriodByBillingAccount.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2018-06-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2018-06-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 42 shown)

- `BalancesGetForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billing period and billingAccountId.
- `MarketplacesListForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and billingAccountId.
- `UsageDetailsListForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on billingAccountId for a scope by billing period.
- `BalancesGetByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billingAccountId.
- `CostTagsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags`: Get cost tags for a billing account.
- `CostTagsCreateOrUpdate` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags`: The operation to create or update cost tags associated with a billing account.
- `MarketplacesListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billingAccountId and current billing period.
- `UsageDetailsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by billingAccountId for a scope by current billing period.
- `MarketplacesListForBillingPeriodByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and departmentId.
- `UsageDetailsListForBillingPeriodByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on departmentId for a scope by billing period.
- `MarketplacesListByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by departmentId and current billing period.
- `UsageDetailsListByDepartment` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by departmentId for a scope by current billing period.
- `MarketplacesListForBillingPeriodByEnrollmentAccount` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and enrollmentAccountId.
- `UsageDetailsListForBillingPeriodByEnrollmentAccount` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on enrollmentAccountId for a scope by billing period.
- `MarketplacesListByEnrollmentAccount` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by enrollmentAccountId and current billing period.
- `UsageDetailsListByEnrollmentAccount` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by enrollmentAccountId for a scope by current billing period.
- `ReservationsDetailsListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `ReservationsDetailsListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `TagsGet` — `GET /providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags`: Get all available tag keys for a billing account.
- `AggregatedCostGetForBillingPeriodByManagementGroup` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`: Provides the aggregate cost of a management group and all child management groups by specified…
- `UsageDetailsListForBillingPeriodByManagementGroup` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage detail records for all subscriptions belonging to a management group scope by…
- `AggregatedCostGetByManagementGroup` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`: Provides the aggregate cost of a management group and all child management groups by current…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2018-06-30-swagger/`.
