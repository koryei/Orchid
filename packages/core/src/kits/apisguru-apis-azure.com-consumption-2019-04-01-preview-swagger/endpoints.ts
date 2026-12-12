/**
 * Endpoint table of the Azure Consumption Management API (2019-04-01-preview).
 *
 * Every OpenAPI operation is one row: method, path template, operation id, SDK
 * method name, description, query parameters (`!` marks a required one) and
 * whether the operation carries a JSON request body. The SDK methods and the
 * MCP tools are generated from this table, so adding an operation is one row.
 */
import type { SdkEndpoint } from "./types";

/** One operation row of the table. */
export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  methodName: string,
  description: string,
  query: readonly string[],
  hasBody: boolean,
];

const BALANCES_ACCOUNT_PATH =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances";
const BALANCES_PERIOD_PATH =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances";
const RESERVATION_ORDER_PATH = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATION_PATH = `${RESERVATION_ORDER_PATH}/reservations/{reservationId}`;
const MANAGEMENT_GROUP_PATH = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const BUDGET_PATH = "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}";
const PRICE_SHEET_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default";

/** Every operation, in specification order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  [
    "GET",
    BALANCES_PERIOD_PATH,
    "Balances_GetForBillingPeriodByBillingAccount",
    "getBalanceForBillingPeriodByBillingAccount",
    "Gets the balances for a scope by billing period and billingAccountId.",
    [],
    false,
  ],
  [
    "GET",
    BALANCES_ACCOUNT_PATH,
    "Balances_GetByBillingAccount",
    "getBalanceByBillingAccount",
    "Gets the balances for a scope by billingAccountId.",
    [],
    false,
  ],
  [
    "GET",
    `${RESERVATION_ORDER_PATH}/providers/Microsoft.Consumption/reservationDetails`,
    "ReservationsDetails_ListByReservationOrder",
    "listReservationDetailsByReservationOrder",
    "Lists the reservations details for provided date range.",
    ["!filter"],
    false,
  ],
  [
    "GET",
    `${RESERVATION_ORDER_PATH}/providers/Microsoft.Consumption/reservationSummaries`,
    "ReservationsSummaries_ListByReservationOrder",
    "listReservationSummariesByReservationOrder",
    "Lists the reservations summaries for daily or monthly grain.",
    ["!grain", "filter"],
    false,
  ],
  [
    "GET",
    `${RESERVATION_PATH}/providers/Microsoft.Consumption/reservationDetails`,
    "ReservationsDetails_ListByReservationOrderAndReservation",
    "listReservationDetailsByReservationOrderAndReservation",
    "Lists the reservations details for a reservation inside a reservation order.",
    ["!filter"],
    false,
  ],
  [
    "GET",
    `${RESERVATION_PATH}/providers/Microsoft.Consumption/reservationSummaries`,
    "ReservationsSummaries_ListByReservationOrderAndReservation",
    "listReservationSummariesByReservationOrderAndReservation",
    "Lists the reservations summaries for a reservation inside a reservation order.",
    ["!grain", "filter"],
    false,
  ],
  [
    "GET",
    "/providers/Microsoft.Consumption/operations",
    "Operations_List",
    "listOperations",
    "Lists all of the available consumption REST API operations.",
    [],
    false,
  ],
  [
    "GET",
    `${MANAGEMENT_GROUP_PATH}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`,
    "AggregatedCost_GetForBillingPeriodByManagementGroup",
    "getAggregatedCostForBillingPeriodByManagementGroup",
    "Provides the aggregate cost of a management group by specified billing period.",
    [],
    false,
  ],
  [
    "GET",
    `${MANAGEMENT_GROUP_PATH}/providers/Microsoft.Consumption/aggregatedcost`,
    "AggregatedCost_GetByManagementGroup",
    "getAggregatedCostByManagementGroup",
    "Provides the aggregate cost of a management group for the current billing period.",
    ["filter"],
    false,
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
    "PriceSheet_GetByBillingPeriod",
    "getPriceSheetByBillingPeriod",
    "Gets the price sheet for a scope by subscriptionId and billing period.",
    ["expand", "skipToken", "top"],
    false,
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
    "Forecasts_List",
    "listForecasts",
    "Lists the forecast charges by subscriptionId.",
    ["filter"],
    false,
  ],
  [
    "GET",
    PRICE_SHEET_PATH,
    "PriceSheet_Get",
    "getPriceSheet",
    "Gets the price sheet for a scope by subscriptionId.",
    ["expand", "skipToken", "top"],
    false,
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
    "ReservationRecommendations_List",
    "listReservationRecommendations",
    "List of recommendations for purchasing reserved instances.",
    ["filter"],
    false,
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Consumption/budgets",
    "Budgets_List",
    "listBudgets",
    "Lists all budgets for the defined scope.",
    [],
    false,
  ],
  [
    "DELETE",
    BUDGET_PATH,
    "Budgets_Delete",
    "deleteBudget",
    "The operation to delete a budget.",
    [],
    false,
  ],
  [
    "GET",
    BUDGET_PATH,
    "Budgets_Get",
    "getBudget",
    "Gets the budget for the scope by budget name.",
    [],
    false,
  ],
  [
    "PUT",
    BUDGET_PATH,
    "Budgets_CreateOrUpdate",
    "createOrUpdateBudget",
    "The operation to create or update a budget.",
    [],
    true,
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Consumption/charges",
    "Charges_ListByScope",
    "listCharges",
    "Lists the charges for the defined scope.",
    ["filter"],
    false,
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Consumption/marketplaces",
    "Marketplaces_List",
    "listMarketplaces",
    "Lists the marketplaces for a scope at the defined scope.",
    ["filter", "top", "skipToken"],
    false,
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Consumption/tags",
    "Tags_Get",
    "getTags",
    "Get all available tag keys for the defined scope.",
    [],
    false,
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.Consumption/usageDetails",
    "UsageDetails_List",
    "listUsageDetails",
    "Lists the usage details for the defined scope.",
    ["expand", "filter", "skipToken", "top", "metric"],
    false,
  ],
  [
    "POST",
    "/{scope}/providers/Microsoft.Consumption/usageDetails/download",
    "UsageDetails_Download",
    "downloadUsageDetails",
    "Download usage details data.",
    ["metric"],
    false,
  ],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_ROWS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** MCP tool name of an operation id (`Balances_Get` -> `consumption_balances_get`). */
export function toolNameOf(operationId: string): string {
  return `consumption_${operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")}`;
}
