/**
 * Operation parameter shapes of the Azure Consumption SDK.
 *
 * Each interface extends the shared paging parameters and adds the path
 * parameters of its scope, so a client method is typed by composition.
 */

import type {
  Balance,
  Budget,
  BudgetsListResult,
  ClientOptions,
  CostTags,
  Grain,
  MarketplacesListResult,
  OperationListResult,
  PriceSheetResult,
  ReservationDetailsListResult,
  ReservationRecommendationsListResult,
  ReservationSummariesListResult,
  Tags,
  UsageDetailsListResult,
} from "./client-kit";
import type { OAuthTokenManager } from "./oauth";

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Paging and filtering parameters shared by list operations. */
export interface ListParams extends CommonParams {
  /** OData filter expression. */
  filter?: string;
  /** Maximum number of results to return. */
  top?: number;
  /** Continuation token from a previous page. */
  skiptoken?: string;
}

/** Parameters of the usage-details list operations. */
export interface UsageDetailsParams extends ListParams {
  /** Expands additional properties or meter details. */
  expand?: string;
  /** OData apply expression used to aggregate usage details. */
  apply?: string;
}

/** Parameters of the marketplace list operations. */
export type MarketplacesParams = ListParams;

/** Parameters of the balance operations. */
export interface BillingAccountParams extends CommonParams {
  /** BillingAccount ID. */
  billingAccountId: string;
}

/** Parameters of the billing-period scoped operations. */
export interface BillingPeriodParams extends BillingAccountParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the department scoped operations. */
export interface DepartmentParams extends CommonParams {
  /** Department ID. */
  departmentId: string;
}

/** Parameters of the billing-period scoped department operations. */
export interface DepartmentBillingPeriodParams extends DepartmentParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the enrollment-account scoped operations. */
export interface EnrollmentAccountParams extends CommonParams {
  /** EnrollmentAccount ID. */
  enrollmentAccountId: string;
}

/** Parameters of the billing-period scoped enrollment-account operations. */
export interface EnrollmentAccountBillingPeriodParams extends EnrollmentAccountParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the subscription scoped operations. */
export interface SubscriptionParams extends CommonParams {
  /** Azure Subscription ID. */
  subscriptionId: string;
}

/** Parameters of the billing-period scoped subscription operations. */
export interface SubscriptionBillingPeriodParams extends SubscriptionParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the price sheet operations. */
export interface PriceSheetParams extends CommonParams {
  /** Expands meter details within the price sheet. */
  expand?: string;
  /** Continuation token from a previous page. */
  skiptoken?: string;
  /** Maximum number of results to return. */
  top?: number;
}

/** Parameters of the reservation detail list operations. */
export interface ReservationDetailsParams extends CommonParams {
  /** Order Id of the reservation. */
  reservationOrderId: string;
  /** Id of the reservation. */
  reservationId?: string;
  /** Filter by usage date range (`ge` / `le`). */
  filter: string;
}

/** Parameters of the reservation summary list operations. */
export interface ReservationSummariesParams extends CommonParams {
  /** Order Id of the reservation. */
  reservationOrderId: string;
  /** Id of the reservation. */
  reservationId?: string;
  /** Can be daily or monthly. */
  grain: Grain;
  /** Filter by usage date range for daily grain. */
  filter?: string;
}

/** Parameters of the reservation recommendations operations. */
export interface ReservationRecommendationsParams extends SubscriptionParams {
  /** Filters by properties/scope and properties/lookBackPeriod. */
  filter?: string;
}

/** Parameters of the tags operation. */
export interface CostTagsParams extends BillingAccountParams {
  /** The cost tags payload to create or update. */
  body?: CostTags;
}

/** Parameters of the budgets list operations. */
export interface BudgetsListParams extends SubscriptionParams {
  /** Azure Resource Group Name. */
  resourceGroupName?: string;
}

/** Parameters of the single budget operations. */
export interface BudgetParams extends SubscriptionParams {
  /** Azure Resource Group Name. */
  resourceGroupName?: string;
  /** Budget Name. */
  budgetName: string;
  /** The budget payload to create or update. */
  body?: Budget;
}

/** Extra client wiring for OAuth-managed access tokens. */
export interface TokenClientOptions {
  /** Single-flight token manager; when present its token replaces `accessToken`. */
  tokenManager?: OAuthTokenManager;
}

/** Full constructor configuration of the SDK client. */
export type ClientConfig = ClientOptions & TokenClientOptions;

/** Typed surface of the client: one method per OpenAPI operation. */
export interface ConsumptionApi {
  getBalancesByBillingAccountByBillingPeriod(params: BillingPeriodParams): Promise<Balance>;
  marketplacesByBillingAccountListByBillingPeriod(
    params: BillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult>;
  usageDetailsByBillingAccountListByBillingPeriod(
    params: BillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult>;
  getBalancesByBillingAccount(params: BillingAccountParams): Promise<Balance>;
  costTagsGet(params: BillingAccountParams): Promise<CostTags>;
  costTagsCreateOrUpdate(params: CostTagsParams): Promise<CostTags>;
  marketplacesByBillingAccountList(
    params: BillingAccountParams & MarketplacesParams
  ): Promise<MarketplacesListResult>;
  usageDetailsByBillingAccountList(
    params: BillingAccountParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult>;
  marketplacesByDepartmentListByBillingPeriod(
    params: DepartmentBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult>;
  usageDetailsByDepartmentListByBillingPeriod(
    params: DepartmentBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult>;
  marketplacesByDepartmentList(params: DepartmentParams & MarketplacesParams): Promise<MarketplacesListResult>;
  usageDetailsByDepartmentList(params: DepartmentParams & UsageDetailsParams): Promise<UsageDetailsListResult>;
  marketplacesByEnrollmentAccountsListByBillingPeriod(
    params: EnrollmentAccountBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult>;
  usageDetailsByEnrollmentAccountListByBillingPeriod(
    params: EnrollmentAccountBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult>;
  marketplacesByEnrollmentAccountsList(
    params: EnrollmentAccountParams & MarketplacesParams
  ): Promise<MarketplacesListResult>;
  usageDetailsByEnrollmentAccountList(
    params: EnrollmentAccountParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult>;
  reservationsDetailsListByReservationOrder(
    params: ReservationDetailsParams
  ): Promise<ReservationDetailsListResult>;
  reservationsSummariesListByReservationOrder(
    params: ReservationSummariesParams
  ): Promise<ReservationSummariesListResult>;
  reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationDetailsParams & { reservationId: string }
  ): Promise<ReservationDetailsListResult>;
  reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationSummariesParams & { reservationId: string }
  ): Promise<ReservationSummariesListResult>;
  operationsList(params?: CommonParams): Promise<OperationListResult>;
  tagsGet(params: BillingAccountParams): Promise<Tags>;
  marketplacesListByBillingPeriod(
    params: SubscriptionBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult>;
  priceSheetGetByBillingPeriod(
    params: SubscriptionBillingPeriodParams & PriceSheetParams
  ): Promise<PriceSheetResult>;
  usageDetailsListByBillingPeriod(
    params: SubscriptionBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult>;
  budgetsList(params: SubscriptionParams): Promise<BudgetsListResult>;
  budgetsDelete(params: BudgetParams): Promise<void>;
  budgetsGet(params: BudgetParams): Promise<Budget>;
  budgetsCreateOrUpdate(params: BudgetParams): Promise<Budget>;
  marketplacesList(params: SubscriptionParams & MarketplacesParams): Promise<MarketplacesListResult>;
  priceSheetGet(params: SubscriptionParams & PriceSheetParams): Promise<PriceSheetResult>;
  reservationRecommendationsList(
    params: ReservationRecommendationsParams
  ): Promise<ReservationRecommendationsListResult>;
  usageDetailsList(params: SubscriptionParams & UsageDetailsParams): Promise<UsageDetailsListResult>;
  budgetsListByResourceGroupName(
    params: SubscriptionParams & { resourceGroupName: string }
  ): Promise<BudgetsListResult>;
  budgetsDeleteByResourceGroupName(params: BudgetParams & { resourceGroupName: string }): Promise<void>;
  budgetsGetByResourceGroupName(params: BudgetParams & { resourceGroupName: string }): Promise<Budget>;
  budgetsCreateOrUpdateByResourceGroupName(
    params: BudgetParams & { resourceGroupName: string }
  ): Promise<Budget>;
}
