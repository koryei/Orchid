/**
 * Typed surface of the Consumption client.
 *
 * The interface is declaration-only: the implementations are installed on the
 * prototype from the route table, so it is erased from the shipped bundle.
 */

import type {
  Balance,
  Budget,
  BudgetsListResult,
  CostTag,
  ForecastsListResult,
  ListQuery,
  ManagementGroupAggregatedCostResult,
  MarketplacesListResult,
  OperationListResult,
  PageQuery,
  PriceSheetResult,
  RequestOptions,
  ReservationDetailsListResult,
  ReservationRecommendationsListResult,
  ReservationSummariesListResult,
  ReservationSummariesQuery,
  TagsResult,
  UsageDetailsListResult,
} from "./types";

/** Every typed operation of the SDK, one method per OpenAPI operation. */
export interface ConsumptionMethods {
  getBalanceForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, options?: RequestOptions): Promise<Balance>;
  listMarketplacesForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  listUsageDetailsForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  getBalanceByBillingAccount(billingAccountId: string, options?: RequestOptions): Promise<Balance>;
  getCostTags(billingAccountId: string, options?: RequestOptions): Promise<CostTag>;
  createOrUpdateCostTags(billingAccountId: string, body: CostTag, options?: RequestOptions): Promise<CostTag>;
  listMarketplacesByBillingAccount(billingAccountId: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  listUsageDetailsByBillingAccount(billingAccountId: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listMarketplacesForBillingPeriodByDepartment(departmentId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  listUsageDetailsForBillingPeriodByDepartment(departmentId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listMarketplacesByDepartment(departmentId: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  listUsageDetailsByDepartment(departmentId: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listMarketplacesForBillingPeriodByEnrollmentAccount(enrollmentAccountId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  listUsageDetailsForBillingPeriodByEnrollmentAccount(enrollmentAccountId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listMarketplacesByEnrollmentAccount(enrollmentAccountId: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  listUsageDetailsByEnrollmentAccount(enrollmentAccountId: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listReservationDetailsByReservationOrder(reservationOrderId: string, filter: string, options?: RequestOptions): Promise<ReservationDetailsListResult>;
  listReservationSummariesByReservationOrder(reservationOrderId: string, grain: string, params?: ReservationSummariesQuery, options?: RequestOptions): Promise<ReservationSummariesListResult>;
  listReservationDetailsByReservationOrderAndReservation(reservationOrderId: string, reservationId: string, filter: string, options?: RequestOptions): Promise<ReservationDetailsListResult>;
  listReservationSummariesByReservationOrderAndReservation(reservationOrderId: string, reservationId: string, grain: string, params?: ReservationSummariesQuery, options?: RequestOptions): Promise<ReservationSummariesListResult>;
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  getTags(billingAccountId: string, options?: RequestOptions): Promise<TagsResult>;
  getAggregatedCostForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string, options?: RequestOptions): Promise<ManagementGroupAggregatedCostResult>;
  listUsageDetailsForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  getAggregatedCostByManagementGroup(managementGroupId: string, options?: RequestOptions): Promise<ManagementGroupAggregatedCostResult>;
  listUsageDetailsByManagementGroup(managementGroupId: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listMarketplacesByBillingPeriod(subscriptionId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  getPriceSheetByBillingPeriod(subscriptionId: string, billingPeriodName: string, params?: PageQuery, options?: RequestOptions): Promise<PriceSheetResult>;
  listUsageDetailsByBillingPeriod(subscriptionId: string, billingPeriodName: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listBudgets(subscriptionId: string, options?: RequestOptions): Promise<BudgetsListResult>;
  deleteBudget(subscriptionId: string, budgetName: string, options?: RequestOptions): Promise<void>;
  getBudget(subscriptionId: string, budgetName: string, options?: RequestOptions): Promise<Budget>;
  createOrUpdateBudget(subscriptionId: string, budgetName: string, body: Budget, options?: RequestOptions): Promise<Budget>;
  listForecasts(subscriptionId: string, params?: { filter?: string }, options?: RequestOptions): Promise<ForecastsListResult>;
  listMarketplaces(subscriptionId: string, params?: ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  getPriceSheet(subscriptionId: string, params?: PageQuery, options?: RequestOptions): Promise<PriceSheetResult>;
  listReservationRecommendations(subscriptionId: string, params?: { filter?: string }, options?: RequestOptions): Promise<ReservationRecommendationsListResult>;
  listUsageDetails(subscriptionId: string, params?: ListQuery, options?: RequestOptions): Promise<UsageDetailsListResult>;
  listBudgetsByResourceGroupName(subscriptionId: string, resourceGroupName: string, options?: RequestOptions): Promise<BudgetsListResult>;
  deleteBudgetByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string, options?: RequestOptions): Promise<void>;
  getBudgetByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string, options?: RequestOptions): Promise<Budget>;
  createOrUpdateBudgetByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string, body: Budget, options?: RequestOptions): Promise<Budget>;
}
