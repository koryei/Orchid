---
name: apisguru-apis-azure-com-consumption-2019-10-01-swagger
description: Call the Azure Consumption Management API (ConsumptionManagementClient, version 2019-10-01, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2019-10-01-swagger.
---

# ConsumptionManagementClient

## When to use this

Use this package when a task is about Azure cost and billing data and you need a typed client instead of hand-written HTTP calls. It covers credits, balances, budgets, charges, marketplaces, price sheets, forecasts, reservation details and summaries, aggregated cost, tags and usage details.

Trigger phrases that should select this package:

- "How much credit is left on this Azure billing profile?" → `credits_get` / `creditsGet`.
- "Show the events or credit lots for a billing profile" → `events_list`, `lots_list`.
- "What is the balance for this billing account or billing period?" → `balances_get_by_billing_account`, `balances_get_for_billing_period_by_billing_account`.
- "List the reserved-instance transactions on this billing account" → `reservation_transactions_list`.
- "Show reservation details or summaries for a reservation order (daily or monthly)" → `reservations_details_list_by_reservation_order`, `reservations_summaries_list_by_reservation_order`.
- "Show reservation details or summaries for one reservation" → `reservations_details_list_by_reservation_order_and_reservation`, `reservations_summaries_list_by_reservation_order_and_reservation`.
- "Which REST operations does the Consumption API expose?" → `operations_list`.
- "What did this management group cost in a billing period?" → `aggregated_cost_get_for_billing_period_by_management_group`, `aggregated_cost_get_by_management_group`.
- "Get the price sheet for a subscription" → `price_sheet_get`, `price_sheet_get_by_billing_period`.
- "Forecast my charges for this subscription" → `forecasts_list`.
- "Create, read, list or delete a budget" → `budgets_create_or_update`, `budgets_get`, `budgets_list`, `budgets_delete`.
- "List charges or marketplace purchases for a scope" → `charges_list`, `marketplaces_list`.
- "Should I buy reserved instances?" → `reservation_recommendations_list`.
- "Which tags are used in this scope?" → `tags_get`.
- "Export usage details, optionally by metric (actual cost, amortized cost, usage)" → `usage_details_list`.

Do not use it for anything outside Azure Consumption, and remember that every call needs a real Azure AD token.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://management.azure.com`. The `api-version` query parameter defaults to `2019-10-01`.
4. Authentication: OAuth 2.0 (`azure_auth`, implicit flow, `user_impersonation` scope). Pass the token as `accessToken`.
5. A `scope` is a resource path without a leading slash, for example `subscriptions/{subscriptionId}` or `providers/Microsoft.Billing/billingAccounts/{billingAccountId}`.
6. Errors are thrown as `ApiError` with `status` and `body`. Retries cover `429`, `502`, `503` and `504`.

## Operations

- `Credits_Get` (`credits_get`) — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary`: the credit summary for a billing account and profile.
- `Events_List` (`events_list`) — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events`: events for a profile between a start and end date.
- `Lots_List` (`lots_list`) — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots`: credit lots for a profile.
- `Balances_GetForBillingPeriodByBillingAccount` (`balances_get_for_billing_period_by_billing_account`) — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`: balances for a billing period.
- `Balances_GetByBillingAccount` (`balances_get_by_billing_account`) — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`: balances for a billing account.
- `ReservationTransactions_List` (`reservation_transactions_list`) — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationTransactions`: reserved-instance transactions.
- `ReservationsDetails_ListByReservationOrder` (`reservations_details_list_by_reservation_order`) — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`: details for a date range.
- `ReservationsSummaries_ListByReservationOrder` (`reservations_summaries_list_by_reservation_order`) — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`: summaries at daily or monthly grain.
- `ReservationsDetails_ListByReservationOrderAndReservation` (`reservations_details_list_by_reservation_order_and_reservation`) — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails`: details for one reservation.
- `ReservationsSummaries_ListByReservationOrderAndReservation` (`reservations_summaries_list_by_reservation_order_and_reservation`) — `GET /providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries`: summaries for one reservation.
- `Operations_List` (`operations_list`) — `GET /providers/Microsoft.Consumption/operations`: every available operation. Takes no input.
- `AggregatedCost_GetForBillingPeriodByManagementGroup` (`aggregated_cost_get_for_billing_period_by_management_group`) — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`: aggregate cost for a billing period.
- `AggregatedCost_GetByManagementGroup` (`aggregated_cost_get_by_management_group`) — `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`: aggregate cost for the current period.
- `PriceSheet_GetByBillingPeriod` (`price_sheet_get_by_billing_period`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`: price sheet for a billing period.
- `Forecasts_List` (`forecasts_list`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`: forecast charges.
- `PriceSheet_Get` (`price_sheet_get`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`: price sheet for a subscription.
- `Budgets_List` (`budgets_list`) — `GET /{scope}/providers/Microsoft.Consumption/budgets`: all budgets on a scope.
- `Budgets_Get` (`budgets_get`) — `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: one budget.
- `Budgets_CreateOrUpdate` (`budgets_create_or_update`) — `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: create or update a budget; needs a JSON `body`.
- `Budgets_Delete` (`budgets_delete`) — `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`: delete a budget. Resolves with no payload.
- `Charges_List` (`charges_list`) — `GET /{scope}/providers/Microsoft.Consumption/charges`: charges, with optional dates, filter and grouping.
- `Marketplaces_List` (`marketplaces_list`) — `GET /{scope}/providers/Microsoft.Consumption/marketplaces`: marketplace purchases.
- `ReservationsDetails_List` (`reservations_details_list`) — `GET /{scope}/providers/Microsoft.Consumption/reservationDetails`: details for a scope and date range.
- `ReservationRecommendations_List` (`reservation_recommendations_list`) — `GET /{scope}/providers/Microsoft.Consumption/reservationRecommendations`: reserved-instance purchase recommendations.
- `ReservationsSummaries_List` (`reservations_summaries_list`) — `GET /{scope}/providers/Microsoft.Consumption/reservationSummaries`: summaries at daily or monthly grain.
- `Tags_Get` (`tags_get`) — `GET /{scope}/providers/Microsoft.Consumption/tags`: available tag keys.
- `UsageDetails_List` (`usage_details_list`) — `GET /{scope}/providers/Microsoft.Consumption/usageDetails`: usage details, with expand, filter, paging and metric.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2019-10-01-swagger/`.
