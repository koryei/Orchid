/**
 * Domain types of the Azure Consumption Management API (2019-04-01-preview).
 *
 * These mirror the OpenAPI definitions of the specification: ARM resources,
 * their properties bags, the request parameter groups and the metric enums.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | undefined;

/** ARM tracked resource envelope. */
export interface Resource {
  id?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** ARM proxy resource envelope. */
export interface ProxyResource {
  eTag?: string;
  id?: string;
  name?: string;
  type?: string;
}

export interface ErrorDetails {
  code?: string;
  message?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
}

export interface AdjustmentDetail {
  name?: string;
  value?: number;
}

export interface BalanceProperties {
  adjustmentDetails?: AdjustmentDetail[];
  adjustments?: number;
  azureMarketplaceServiceCharges?: number;
  beginningBalance?: number;
  billingFrequency?: "Month" | "Quarter" | "Year";
  chargesBilledSeparately?: number;
  currency?: string;
  endingBalance?: number;
  newPurchases?: number;
  newPurchasesDetails?: AdjustmentDetail[];
  priceHidden?: boolean;
  serviceOverage?: number;
  totalOverage?: number;
  totalUsage?: number;
  utilized?: number;
}

export interface Balance extends Resource {
  properties?: BalanceProperties;
}

export interface ReservationDetailProperties {
  instanceId?: string;
  reservationId?: string;
  reservationOrderId?: string;
  reservedHours?: number;
  skuName?: string;
  totalReservedQuantity?: number;
  usageDate?: string;
  usedHours?: number;
}

export interface ReservationDetail extends Resource {
  properties?: ReservationDetailProperties;
}

export interface ReservationDetailsListResult {
  nextLink?: string;
  value?: ReservationDetail[];
}

export interface ReservationSummaryProperties {
  avgUtilizationPercentage?: number;
  maxUtilizationPercentage?: number;
  minUtilizationPercentage?: number;
  reservationId?: string;
  reservationOrderId?: string;
  reservedHours?: number;
  skuName?: string;
  usageDate?: string;
  usedHours?: number;
}

export interface ReservationSummary extends Resource {
  properties?: ReservationSummaryProperties;
}

export interface ReservationSummariesListResult {
  nextLink?: string;
  value?: ReservationSummary[];
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface ManagementGroupAggregatedCostProperties {
  azureCharges?: number;
  billingPeriodId?: string;
  chargesBilledSeparately?: number;
  children?: ManagementGroupAggregatedCostResult[];
  currency?: string;
  excludedSubscriptions?: string[];
  includedSubscriptions?: string[];
  marketplaceCharges?: number;
  usageEnd?: string;
  usageStart?: string;
}

export interface ManagementGroupAggregatedCostResult extends Resource {
  properties?: ManagementGroupAggregatedCostProperties;
}

export interface MeterDetails {
  meterCategory?: string;
  meterLocation?: string;
  meterName?: string;
  meterSubCategory?: string;
  pretaxStandardRate?: number;
  serviceName?: string;
  serviceTier?: string;
  totalIncludedQuantity?: number;
  unit?: string;
}

export interface MeterDetailsResponse {
  meterCategory?: string;
  meterName?: string;
  meterSubCategory?: string;
  serviceFamily?: string;
  unitOfMeasure?: string;
}

export interface PriceSheetProperties {
  billingPeriodId?: string;
  currencyCode?: string;
  includedQuantity?: number;
  meterDetails?: MeterDetails;
  meterId?: string;
  offerId?: string;
  partNumber?: string;
  unitOfMeasure?: string;
  unitPrice?: number;
}

export interface PriceSheetModel {
  nextLink?: string;
  pricesheets?: PriceSheetProperties[];
}

export interface PriceSheetResult extends Resource {
  properties?: PriceSheetModel;
}

export interface ForecastConfidenceLevel {
  bound?: "Upper" | "Lower";
  percentage?: number;
  value?: number;
}

export interface ForecastProperties {
  charge?: number;
  chargeType?: "Actual" | "Forecast";
  confidenceLevels?: ForecastConfidenceLevel[];
  currency?: string;
  grain?: "Daily" | "Monthly" | "Yearly";
  usageDate?: string;
}

export interface Forecast extends Resource {
  properties?: ForecastProperties;
}

export interface ForecastsListResult {
  value?: Forecast[];
}

export interface ReservationRecommendationProperties {
  costWithNoReservedInstances?: number;
  firstUsageDate?: string;
  lookBackPeriod?: string;
  meterId?: string;
  netSavings?: number;
  recommendedQuantity?: number;
  scope?: string;
  term?: string;
  totalCostWithReservedInstances?: number;
}

export interface ReservationRecommendation extends Resource {
  location?: string;
  sku?: string;
  properties?: ReservationRecommendationProperties;
}

export interface ReservationRecommendationsListResult {
  nextLink?: string;
  value?: ReservationRecommendation[];
}

export interface BudgetTimePeriod {
  endDate?: string;
  startDate: string;
}

export interface CurrentSpend {
  amount?: number;
  unit?: string;
}

export interface Filters {
  meters?: string[];
  resourceGroups?: string[];
  resources?: string[];
  tags?: Record<string, string[]>;
}

export interface Notification {
  contactEmails: string[];
  contactGroups?: string[];
  contactRoles?: string[];
  enabled: boolean;
  operator: "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";
  threshold: number;
}

export interface BudgetProperties {
  amount: number;
  category: "Cost" | "Usage";
  currentSpend?: CurrentSpend;
  filters?: Filters;
  notifications?: Record<string, Notification>;
  timeGrain: "Monthly" | "Quarterly" | "Annually";
  timePeriod: BudgetTimePeriod;
}

export interface Budget extends ProxyResource {
  properties?: BudgetProperties;
}

export interface BudgetsListResult {
  nextLink?: string;
  value?: Budget[];
}

export interface ChargeSummaryProperties {
  azureCharges?: number;
  billingPeriodId?: string;
  chargesBilledSeparately?: number;
  currency?: string;
  marketplaceCharges?: number;
  usageEnd?: string;
  usageStart?: string;
}

export interface ChargeSummary extends Resource {
  properties?: ChargeSummaryProperties;
}

export interface MarketplaceProperties {
  accountName?: string;
  additionalProperties?: string;
  billingPeriodId?: string;
  consumedQuantity?: number;
  consumedService?: string;
  costCenter?: string;
  currency?: string;
  departmentName?: string;
  instanceId?: string;
  instanceName?: string;
  isEstimated?: boolean;
  isRecurringCharge?: boolean;
  meterId?: string;
  offerName?: string;
  orderNumber?: string;
  planName?: string;
  pretaxCost?: number;
  publisherName?: string;
  resourceGroup?: string;
  resourceRate?: number;
  subscriptionGuid?: string;
  subscriptionName?: string;
  unitOfMeasure?: string;
  usageEnd?: string;
  usageStart?: string;
}

export interface Marketplace extends Resource {
  properties?: MarketplaceProperties;
}

export interface MarketplacesListResult {
  nextLink?: string;
  value?: Marketplace[];
}

export interface Tag {
  key?: string;
}

export interface TagProperties {
  tags?: Tag[];
}

export interface TagsResult extends ProxyResource {
  properties?: TagProperties;
}

export interface UsageDetailProperties {
  accountName?: string;
  accountOwnerId?: string;
  additionalInfo?: string;
  billingAccountId?: string;
  billingAccountName?: string;
  billingCurrency?: string;
  billingPeriodEndDate?: string;
  billingPeriodStartDate?: string;
  billingProfileId?: string;
  billingProfileName?: string;
  chargeType?: string;
  consumedService?: string;
  cost?: number;
  costCenter?: string;
  date?: string;
  effectivePrice?: number;
  frequency?: string;
  invoiceSection?: string;
  isAzureCreditEligible?: boolean;
  meterDetails?: MeterDetailsResponse;
  meterId?: string;
  offerId?: string;
  partNumber?: string;
  planName?: string;
  product?: string;
  productOrderId?: string;
  productOrderName?: string;
  publisherName?: string;
  publisherType?: string;
  quantity?: number;
  reservationId?: string;
  reservationName?: string;
  resourceGroup?: string;
  resourceId?: string;
  resourceLocation?: string;
  resourceName?: string;
  serviceInfo1?: string;
  serviceInfo2?: string;
  subscriptionId?: string;
  subscriptionName?: string;
  term?: string;
  unitPrice?: number;
}

export interface UsageDetail extends Resource {
  properties?: UsageDetailProperties;
}

export interface UsageDetailsListResult {
  nextLink?: string;
  value?: UsageDetail[];
}

export interface DownloadUrl {
  downloadUrl?: string;
  validTill?: string;
}

export interface UsageDetailsDownloadResponse extends Resource {
  properties?: DownloadUrl;
}

/** Retry and timeout knobs shared by every request. */
export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Scope of a billing account. */
export interface BillingAccountScope {
  billingAccountId: string;
}

/** Scope of a billing period inside a billing account. */
export interface BillingPeriodScope extends BillingAccountScope {
  billingPeriodName: string;
}

/** Scope of a reservation order. */
export interface ReservationOrderScope {
  reservationOrderId: string;
}

/** Scope of a reservation inside a reservation order. */
export interface ReservationScope extends ReservationOrderScope {
  reservationId: string;
}

/** Scope of a management group. */
export interface ManagementGroupScope {
  managementGroupId: string;
}

/** Scope of a subscription. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Parameters addressing an arbitrary ARM scope. */
export interface ScopeParams {
  scope: string;
}

/** Parameters addressing one budget. */
export interface BudgetScope extends ScopeParams {
  budgetName: string;
}

/** Parameters of a budget create-or-update call. */
export interface CreateBudgetParams extends BudgetScope {
  body: Budget;
}

export interface ListReservationDetailsParams extends ReservationOrderScope {
  filter: string;
}

export interface ListReservationSummariesParams extends ReservationOrderScope {
  grain: "daily" | "monthly";
  filter?: string;
}

export interface ListReservationDetailsByReservationParams extends ReservationScope {
  filter: string;
}

export interface ListReservationSummariesByReservationParams extends ReservationScope {
  grain: "daily" | "monthly";
  filter?: string;
}

export interface PriceSheetParams extends SubscriptionScope {
  expand?: string;
  skipToken?: string;
  top?: number;
}

export interface PriceSheetByBillingPeriodParams extends PriceSheetParams {
  billingPeriodName: string;
}

export interface ListForecastsParams extends SubscriptionScope {
  filter?: string;
}

export interface ListReservationRecommendationsParams extends SubscriptionScope {
  filter?: string;
}

export interface ListMarketplacesParams extends ScopeParams {
  filter?: string;
  top?: number;
  skipToken?: string;
}

export interface ListChargesParams extends ScopeParams {
  filter?: string;
}

export interface ListUsageDetailsParams extends ScopeParams {
  expand?: string;
  filter?: string;
  skipToken?: string;
  top?: number;
  metric?: MetricType;
}

export interface DownloadUsageDetailsParams extends ScopeParams {
  metric?: MetricType;
}

export interface AggregatedCostParams extends ManagementGroupScope {
  filter?: string;
}

export interface AggregatedCostByBillingPeriodParams extends ManagementGroupScope {
  billingPeriodName: string;
}

/** Cost/usage metric selector of usage-detail queries. */
export type MetricType = "actualcost" | "amortizedcost" | "usage";

/** Aggregation grain of reservation summaries. */
export type DataGrain = "daily" | "monthly";
