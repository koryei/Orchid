---
name: apisguru-apis-azure-com-consumption-2019-05-01-preview-swagger
description: Call the ConsumptionManagementClient API (version 2019-05-01-preview, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger. Use when a task mentions ConsumptionManagementClient or operations such as BalancesGetForBillingPeriodByBillingAccount, BalancesGetByBillingAccount, ReservationsDetailsListByReservationOrder.
---

# ConsumptionManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete requests that should trigger this package:

- "List the Azure budgets on this subscription." → `budgets_list` (`client.budgetsList`)
- "Create or update a budget with a spending limit." → `budgets_create_or_update` (`client.budgetsCreateOrUpdate`)
- "Delete the budget named TestBudget." → `budgets_delete` (`client.budgetsDelete`)
- "What is my balance for billing period 201702?" → `balances_get_for_billing_period_by_billing_account` (`client.balancesGetForBillingPeriodByBillingAccount`)
- "Show the balance for this billing account." → `balances_get_by_billing_account` (`client.balancesGetByBillingAccount`)
- "How much did this management group spend this billing period?" → `aggregated_cost_get_for_billing_period_by_management_group` (`client.aggregatedCostGetForBillingPeriodByManagementGroup`)
- "Aggregate cost for a management group, filtered by date." → `aggregated_cost_get_by_management_group` (`client.aggregatedCostGetByManagementGroup`)
- "List my usage details as actual cost, amortized cost or usage." → `usage_details_list` (`client.usageDetailsList`)
- "Give me a download link for my usage details." → `usage_details_download` (`client.usageDetailsDownload`)
- "List marketplace charges for this scope." → `marketplaces_list` (`client.marketplacesList`)
- "List the charges for this scope." → `charges_list_by_scope` (`client.chargesListByScope`)
- "Which tag keys exist at this scope?" → `tags_get` (`client.tagsGet`)
- "Show the price sheet for a billing period." → `price_sheet_get_by_billing_period` (`client.priceSheetGetByBillingPeriod`)
- "Forecast my charges for this subscription." → `forecasts_list` (`client.forecastsList`)
- "What reserved instances should I buy?" → `reservation_recommendations_list` (`client.reservationRecommendationsList`)
- "Show my reservation details or summaries for an order." → `reservations_details_list_by_reservation_order`, `reservations_summaries_list_by_reservation_order`
- "What can the Consumption REST API do?" → `operations_list` (`client.operationsList`)

Do not use it for Azure resources outside the Microsoft.Consumption provider (for example Cost Management exports); this package only covers the 22 operations listed below.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). `OrchidClient` has one method per operation, named in camelCase after the operation id (`Operations_List` becomes `operationsList`).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, named in snake_case (`Operations_List` becomes `operations_list`). `createMcpServer(client)` builds a server whose `callTool(name, input)` runs one tool.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass an Azure AD token as `accessToken`; it is sent as `Authorization: Bearer <token>`. A function may be passed instead, and it is called once per request.
5. `api-version` is added to every request automatically (default `2019-05-01-preview`).
6. `scope` is a raw ARM resource path such as `subscriptions/{subscriptionId}` or `providers/Microsoft.Billing/billingAccounts/123456`. It keeps its slashes; every other path parameter is checked and URL-encoded.

## Operations (22)

- `BalancesGetForBillingPeriodByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billing period and billingAccountId.
- `BalancesGetByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`: Gets the balances for a scope by billingAccountId.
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
- `ReservationRecommendationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations`: List of recommendations for purchasing reserved instances.
- `BudgetsList` — `GET /{scope}/providers/Microsoft.Consumption/budgets`: Lists all budgets for the defined scope.
- `BudgetsGet` — `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: Gets the budget for the scope by budget name.
- `BudgetsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to create or update a budget.
- `BudgetsDelete` — `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: The operation to delete a budget.
- `ChargesListByScope` — `GET /{scope}/providers/Microsoft.Consumption/charges`: Lists the charges based for the defined scope.
- `MarketplacesList` — `GET /{scope}/providers/Microsoft.Consumption/marketplaces`: Lists the marketplaces for a scope at the defined scope.
- `TagsGet` — `GET /{scope}/providers/Microsoft.Consumption/tags`: Get all available tag keys for the defined scope
- `UsageDetailsList` — `GET /{scope}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for the defined scope.
- `UsageDetailsDownload` — `POST /{scope}/providers/Microsoft.Consumption/usageDetails/download`: Download usage details data.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger/`.
