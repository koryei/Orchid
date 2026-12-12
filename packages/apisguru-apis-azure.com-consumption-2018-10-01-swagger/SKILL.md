---
name: apisguru-apis-azure-com-consumption-2018-10-01-swagger
description: Call the ConsumptionManagementClient API (version 2018-10-01, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2018-10-01-swagger. Use when a task mentions ConsumptionManagementClient or operations such as TenantsGet, ChargesListForBillingPeriodByDepartment, ChargesListByDepartment.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should bring you here:

- "List the budgets of an Azure subscription." → `BudgetsList`, or `BudgetsListByResourceGroupName` for one resource group.
- "Create or update a budget." → `BudgetsCreateOrUpdate` (a `PUT` with a budget body); use `BudgetsGet` first to read the latest `eTag`.
- "Delete a budget." → `BudgetsDelete` or `BudgetsDeleteByResourceGroupName`.
- "Show my Azure usage details for this month." → `UsageDetailsList` for a subscription, or `UsageDetailsListByBillingPeriod` for a named billing period.
- "Group usage by tag." → `UsageDetailsList` with `$apply: "groupby((tags))"`.
- "What is my current balance?" → `BalancesGetByBillingAccount`, or `BalancesGetForBillingPeriodByBillingAccount` for one period.
- "List marketplace purchases." → `MarketplacesList`, or the billing-period, billing-account, department, enrollment-account or management-group variants.
- "What did this department or enrollment account spend?" → `ChargesListByDepartment`, `ChargesListForBillingPeriodByDepartment`, `ChargesListByEnrollmentAccount` or `ChargesListForBillingPeriodByEnrollmentAccount`.
- "How much is this management group spending?" → `AggregatedCostGetByManagementGroup` or `AggregatedCostGetForBillingPeriodByManagementGroup`.
- "How well are my reserved instances used?" → `ReservationsSummariesListByReservationOrder` (pass `grain` as `daily` or `monthly`) and `ReservationsDetailsListByReservationOrder`.
- "Should I buy reserved instances?" → `ReservationRecommendationsList`.
- "What will I spend next month?" → `ForecastsList`.
- "What are the prices?" → `PriceSheetGet` or `PriceSheetGetByBillingPeriod`.
- "Which tag keys exist on this billing account?" → `TagsGet`.
- "What can this API do?" → `OperationsList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2018-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2018-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`. The client adds `api-version=2018-10-01` to every request.
4. Authentication: OAuth 2.0 (`azureauth`). Pass `accessToken` to the client to send it as a `Bearer` token.

## Operations (25 of 47 shown)

- `TenantsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/tenants`: Gets a Tenant Properties.
- `ChargesListForBillingPeriodByDepartment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges`: Lists the charges based on departmentId by billing period.
- `ChargesListByDepartment` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Consumption/charges`: Lists the charges by departmentId.
- `ChargesListForBillingPeriodByEnrollmentAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges`: Lists the charges based on enrollmentAccountId by billing period.
- `ChargesListByEnrollmentAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/charges`: Lists the charges by enrollmentAccountId.
- `BalancesGetForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billing period and billingAccountId.
- `MarketplacesListForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and billingAccountId.
- `UsageDetailsListForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details based on billingAccountId for a scope by billing period.
- `BalancesGetByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billingAccountId.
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

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2018-10-01-swagger/`.
