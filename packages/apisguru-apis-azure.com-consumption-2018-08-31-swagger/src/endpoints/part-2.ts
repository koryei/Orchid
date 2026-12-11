import type { EndpointRow } from "../table.js";

const S = "/subscriptions/{subscriptionId}";
const M = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";

export const PART_2: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.Consumption/operations", "Operations_List"],
  ["GET", "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags", "Tags_Get"],
  ["GET", `${M}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`, "AggregatedCost_GetForBillingPeriodByManagementGroup"],
  ["GET", `${M}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`, "UsageDetails_ListForBillingPeriodByManagementGroup"],
  ["GET", `${M}/providers/Microsoft.Consumption/aggregatedcost`, "AggregatedCost_GetByManagementGroup"],
  ["GET", `${M}/providers/Microsoft.Consumption/usageDetails`, "UsageDetails_ListByManagementGroup"],
  ["GET", `${S}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces`, "Marketplaces_ListByBillingPeriod"],
  ["GET", `${S}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`, "PriceSheet_GetByBillingPeriod"],
  ["GET", `${S}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`, "UsageDetails_ListByBillingPeriod"],
  ["GET", `${S}/providers/Microsoft.Consumption/budgets`, "Budgets_List"],
  ["DELETE", `${S}/providers/Microsoft.Consumption/budgets/{budgetName}`, "Budgets_Delete"],
  ["GET", `${S}/providers/Microsoft.Consumption/budgets/{budgetName}`, "Budgets_Get"],
  ["PUT", `${S}/providers/Microsoft.Consumption/budgets/{budgetName}`, "Budgets_CreateOrUpdate"],
  ["GET", `${S}/providers/Microsoft.Consumption/forecasts`, "Forecasts_List"],
  ["GET", `${S}/providers/Microsoft.Consumption/marketplaces`, "Marketplaces_List"],
  ["GET", `${S}/providers/Microsoft.Consumption/pricesheets/default`, "PriceSheet_Get"],
  ["GET", `${S}/providers/Microsoft.Consumption/reservationRecommendations`, "ReservationRecommendations_List"],
  ["GET", `${S}/providers/Microsoft.Consumption/usageDetails`, "UsageDetails_List"],
  ["GET", `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets`, "Budgets_ListByResourceGroupName"],
  ["DELETE", `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`, "Budgets_DeleteByResourceGroupName"],
  ["GET", `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`, "Budgets_GetByResourceGroupName"],
  ["PUT", `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}`, "Budgets_CreateOrUpdateByResourceGroupName"],
];
