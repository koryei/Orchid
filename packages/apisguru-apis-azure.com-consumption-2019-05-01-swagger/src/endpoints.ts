/**
 * Endpoint table of the Azure Consumption Management API (2019-05-01).
 *
 * One row per OpenAPI operation: `[method, path template, operationId,
 * query spec?, "body"?]`. The query spec is a comma separated list of
 * `param:queryName` entries, a trailing `!` marking a required parameter.
 * Everything else (SDK methods, MCP tools, Zod schemas) is derived from here.
 */

/** One table row of the API surface. */
export type ApiRow = readonly [method: string, path: string, operationId: string, query?: string, body?: string];

/** 100% of the operations defined in the OpenAPI document. */
export const API_ROWS: readonly ApiRow[] = [
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", "Balances_GetForBillingPeriodByBillingAccount"],
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", "Balances_GetByBillingAccount"],
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByBillingAccountId", "filter:$filter!"],
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByBillingAccountId", "grain:grain!,filter:$filter"],
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/microsoft.consumption/ReservationRecommendations", "ReservationRecommendations_ListByBillingAccountId", "filter:$filter"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrder", "filter:$filter!"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrder", "grain:grain!,filter:$filter"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrderAndReservation", "filter:$filter!"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrderAndReservation", "grain:grain!,filter:$filter"],
  ["GET", "/providers/Microsoft.Consumption/operations", "Operations_List"],
  ["GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetForBillingPeriodByManagementGroup"],
  ["GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetByManagementGroup", "filter:$filter"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", "PriceSheet_GetByBillingPeriod", "expand:$expand,skiptoken:$skiptoken,top:$top"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", "Forecasts_List", "filter:$filter"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", "PriceSheet_Get", "expand:$expand,skiptoken:$skiptoken,top:$top"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", "ReservationRecommendations_List", "filter:$filter"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/budgets", "Budgets_List"],
  ["DELETE", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_Delete"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_Get"],
  ["PUT", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_CreateOrUpdate", "", "body"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/charges", "Charges_ListByScope", "filter:$filter"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/marketplaces", "Marketplaces_List", "filter:$filter,top:$top,skiptoken:$skiptoken"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/tags", "Tags_Get"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/usageDetails", "UsageDetails_List", "expand:$expand,filter:$filter,skiptoken:$skiptoken,top:$top,metric:metric"],
];

/** One parsed query parameter of a row. */
export interface QueryField {
  readonly param: string;
  readonly query: string;
  readonly required: boolean;
}

/** Parses the query spec of a row into its fields. */
export function queryFields(row: ApiRow): readonly QueryField[] {
  const spec = row[3] ?? "";
  if (spec.length === 0) {
    return [];
  }
  return spec.split(",").map((entry) => {
    const required = entry.endsWith("!");
    const clean = required ? entry.slice(0, -1) : entry;
    const [param = "", query = param] = clean.split(":");
    return { param, query, required };
  });
}

/** True when the operation accepts a JSON body. */
export function hasBody(row: ApiRow): boolean {
  return row[4] === "body";
}

/** Unique `{placeholder}` names of a row's path template. */
export function pathNamesOf(row: ApiRow): readonly string[] {
  const names: string[] = [];
  for (const match of row[1].matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `Balances_GetByBillingAccount` -> `balancesGetByBillingAccount`. */
export function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/** `Balances_GetByBillingAccount` -> `balances_get_by_billing_account`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Indexes the rows by operation id. */
export const ROW_BY_OPERATION: ReadonlyMap<string, ApiRow> = new Map(
  API_ROWS.map((row) => [row[2], row])
);
