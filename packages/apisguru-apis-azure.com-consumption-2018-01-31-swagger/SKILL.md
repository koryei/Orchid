---
name: apisguru-apis-azure-com-consumption-2018-01-31-swagger
description: Call the ConsumptionManagementClient API (version 2018-01-31, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2018-01-31-swagger. Use when a task mentions ConsumptionManagementClient or operations such as ReservationsDetailsListByReservationOrder, ReservationsSummariesListByReservationOrder, ReservationsDetailsListByReservationOrderAndReservation.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2018-01-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2018-01-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (19)

- `ReservationsDetailsListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrder` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `ReservationsDetailsListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails`: Lists the reservations details for provided date range.
- `ReservationsSummariesListByReservationOrderAndReservation` — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries`: Lists the reservations summaries for daily or monthly grain.
- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `MarketplacesListByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by billing period and subscriptionId.
- `PriceSheetGetByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`: Get the price sheet for a scope by subscriptionId and billing period.
- `UsageDetailsListByBillingPeriod` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope by billing period.
- `BudgetsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets`: Lists all budgets for a subscription.
- `BudgetsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}`: Gets the budget for a subscription by budget name.
- `BudgetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to create or update a budget.
- `BudgetsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to delete a budget.
- `MarketplacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope by subscriptionId.
- `PriceSheetGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`: Gets the price sheet for a scope by subscriptionId.
- `UsageDetailsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope by billing period.
- `BudgetsListByResourceGroupName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets`: Lists all budgets for a resource group under a subscription.
- `BudgetsGetByResourceGroupName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`: Gets the budget for a resource group under a subscription by budget name.
- `BudgetsCreateOrUpdateByResourceGroupName` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to create or update a budget.
- `BudgetsDeleteByResourceGroupName` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to delete a budget.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2018-01-31-swagger/`.
