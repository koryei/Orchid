---
name: apisguru-apis-azure-com-consumption-2019-10-01-swagger
description: Call the ConsumptionManagementClient API (version 2019-10-01, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2019-10-01-swagger. Use when a task mentions ConsumptionManagementClient or operations such as CreditsGet, EventsList, LotsList.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 27 shown)

- `CreditsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary`: The credit summary by billingAccountId and billingProfileId.
- `EventsList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events`: Lists the events by billingAccountId and billingProfileId for given start and end date.
- `LotsList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots`: Lists the lots by billingAccountId and billingProfileId.
- `BalancesGetForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billing period and billingAccountId.
- `BalancesGetByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billingAccountId.
- `ReservationTransactionsList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationTransactions`: List of transactions for reserved instances on billing account scope
- `ReservationsDetailsListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `ReservationsDetailsListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `AggregatedCostGetForBillingPeriodByManagementGroup` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`: Provides the aggregate cost of a management group and all child management groups by specified…
- `AggregatedCostGetByManagementGroup` — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`: Provides the aggregate cost of a management group and all child management groups by current…
- `PriceSheetGetByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`: Get the price sheet for a scope by subscriptionId and billing period.
- `ForecastsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`: Lists the forecast charges by subscriptionId.
- `PriceSheetGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`: Gets the price sheet for a scope by subscriptionId.
- `BudgetsList` — `GET /{scope}/providers/Microsoft.Consumption/budgets`: Lists all budgets for the defined scope.
- `BudgetsGet` — `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: Gets the budget for the scope by budget name.
- `BudgetsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to create or update a budget.
- `BudgetsDelete` — `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to delete a budget.
- `ChargesList` — `GET /{scope}/providers/Microsoft.Consumption/charges`: Lists the charges based for the defined scope.
- `MarketplacesList` — `GET /{scope}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope at the defined scope.
- `ReservationsDetailsList` — `GET /{scope}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for the defined scope and provided date range.
- `ReservationRecommendationsList` — `GET /{scope}/providers/Microsoft.Consumption/reservationRecommendations`: List of recommendations for purchasing reserved instances.
- `ReservationsSummariesList` — `GET /{scope}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for the defined scope daily or monthly grain.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2019-10-01-swagger/`.
