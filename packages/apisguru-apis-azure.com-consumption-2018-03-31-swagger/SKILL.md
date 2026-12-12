---
name: apisguru-apis-azure-com-consumption-2018-03-31-swagger
description: Call the ConsumptionManagementClient API (version 2018-03-31, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2018-03-31-swagger. Use when a task mentions ConsumptionManagementClient or operations such as GetBalancesByBillingAccountByBillingPeriod, MarketplacesByBillingAccountListByBillingPeriod, UsageDetailsByBillingAccountListByBillingPeriod.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2018-03-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2018-03-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 37 shown)

- `GetBalancesByBillingAccountByBillingPeriod` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billing period and billingAccountId.
- `MarketplacesByBillingAccountListByBillingPeriod` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and billingAccountId.
- `UsageDetailsByBillingAccountListByBillingPeriod` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on billingAccountId for a scope by billing period.
- `GetBalancesByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billingAccountId.
- `CostTagsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags`: Get cost tags for a billing account.
- `CostTagsCreateOrUpdate` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags`: The operation to create or update cost tags associated with a billing account.
- `MarketplacesByBillingAccountList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billingAccountId and current billing period.
- `UsageDetailsByBillingAccountList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by billingAccountId for a scope by current billing period.
- `MarketplacesByDepartmentListByBillingPeriod` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and departmentId.
- `UsageDetailsByDepartmentListByBillingPeriod` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on departmentId for a scope by billing period.
- `MarketplacesByDepartmentList` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by departmentId and current billing period.
- `UsageDetailsByDepartmentList` — `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by departmentId for a scope by current billing period.
- `MarketplacesByEnrollmentAccountsListByBillingPeriod` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and enrollmentAccountId.
- `UsageDetailsByEnrollmentAccountListByBillingPeriod` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on enrollmentAccountId for a scope by billing period.
- `MarketplacesByEnrollmentAccountsList` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by enrollmentAccountId and current billing period.
- `UsageDetailsByEnrollmentAccountList` — `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details by enrollmentAccountId for a scope by current billing period.
- `ReservationsDetailsListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `ReservationsDetailsListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `TagsGet` — `GET /providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags`: Get all available tag keys for a billing account.
- `MarketplacesListByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and subscriptionId.
- `PriceSheetGetByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`: Get the price sheet for a scope by subscriptionId and billing period.
- `UsageDetailsListByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope by billing period.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2018-03-31-swagger/`.
