/**
 * Public type surface for the Azure Consumption SDK and MCP server.
 *
 * Every interface mirrors the schema names of the Consumption OpenAPI document
 * (`apisguru-apis-azure.com-consumption-2019-01-01-swagger`).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Granularity accepted by the reservation summary operations. */
export type DataGrain = "daily" | "monthly";

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Resource envelope carrying an eTag for optimistic concurrency. */
export interface ProxyResource extends Resource {
  readonly eTag?: string;
}

/** The properties of a balance. */
export interface BalanceProperties {
  readonly adjustmentDetails?: readonly { readonly name?: string; readonly value?: number }[];
  readonly adjustments?: number;
  readonly azureMarketplaceServiceCharges?: number;
  readonly beginningBalance?: number;
  readonly billingFrequency?: "Month" | "Quarter" | "Year";
  readonly chargesBilledSeparately?: number;
  readonly currency?: string;
  readonly endingBalance?: number;
  readonly newPurchases?: number;
  readonly newPurchasesDetails?: readonly { readonly name?: string; readonly value?: number }[];
  readonly priceHidden?: boolean;
  readonly serviceOverage?: number;
  readonly totalOverage?: number;
  readonly totalUsage?: number;
  readonly utilized?: number;
}

/** A balance resource. */
export interface Balance extends Resource {
  readonly properties?: BalanceProperties;
}

/** The current amount of cost tracked by a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Filters applied to a budget. */
export interface Filters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
  readonly tags?: Readonly<Record<string, readonly string[]>>;
}

/** A notification attached to a budget. */
export interface Notification {
  readonly contactEmails: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled: boolean;
  readonly operator: "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";
  readonly threshold: number;
}

/** The start and end date of a budget. */
export interface BudgetTimePeriod {
  readonly endDate?: string;
  readonly startDate: string;
}

/** The properties of a budget. */
export interface BudgetProperties {
  readonly amount: number;
  readonly category: "Cost" | "Usage";
  readonly currentSpend?: CurrentSpend;
  readonly filters?: Filters;
  readonly notifications?: Readonly<Record<string, Notification>>;
  readonly timeGrain: "Monthly" | "Quarterly" | "Annually" | "BillingMonth" | "BillingQuarter" | "BillingAnnual";
  readonly timePeriod: BudgetTimePeriod;
}

/** A budget resource. */
export interface Budget extends ProxyResource {
  readonly properties?: BudgetProperties;
}

/** Result of listing budgets. */
export interface BudgetsListResult {
  readonly nextLink?: string;
  readonly value?: readonly Budget[];
}

/** The properties of a charge summary. */
export interface ChargeSummaryProperties {
  readonly azureCharges?: number;
  readonly billingPeriodId?: string;
  readonly chargesBilledSeparately?: number;
  readonly currency?: string;
  readonly marketplaceCharges?: number;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** A charge summary resource. */
export interface ChargeSummary extends Resource {
  readonly properties?: ChargeSummaryProperties;
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** A forecast resource. */
export interface Forecast extends Resource {
  readonly properties?: ForecastProperties;
}

/** The properties of a forecast. */
export interface ForecastProperties {
  readonly charge?: number;
  readonly chargeType?: "Actual" | "Forecast";
  readonly confidenceLevels?: readonly {
    readonly bound?: "Upper" | "Lower";
    readonly percentage?: number;
    readonly value?: number;
  }[];
  readonly currency?: string;
  readonly grain?: "Daily" | "Monthly" | "Yearly";
  readonly usageDate?: string;
}

/** Result of listing forecasts. */
export interface ForecastsListResult {
  readonly value?: readonly Forecast[];
}

/** The properties of a management group aggregated cost. */
export interface ManagementGroupAggregatedCostProperties {
  readonly azureCharges?: number;
  readonly billingPeriodId?: string;
  readonly chargesBilledSeparately?: number;
  readonly children?: readonly ManagementGroupAggregatedCostResult[];
  readonly currency?: string;
  readonly excludedSubscriptions?: readonly string[];
  readonly includedSubscriptions?: readonly string[];
  readonly marketplaceCharges?: number;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** A management group aggregated cost resource. */
export interface ManagementGroupAggregatedCostResult extends Resource {
  readonly properties?: ManagementGroupAggregatedCostProperties;
}

/** The properties of the meter details. */
export interface MeterDetails {
  readonly meterCategory?: string;
  readonly meterLocation?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly pretaxStandardRate?: number;
  readonly serviceName?: string;
  readonly serviceTier?: string;
  readonly totalIncludedQuantity?: number;
  readonly unit?: string;
}

/** A marketplace usage detail resource. */
export interface Marketplace extends Resource {
  readonly properties?: MarketplaceProperties;
}

/** The properties of a marketplace usage detail. */
export interface MarketplaceProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billingPeriodId?: string;
  readonly consumedQuantity?: number;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceName?: string;
  readonly isEstimated?: boolean;
  readonly isRecurringCharge?: boolean;
  readonly meterId?: string;
  readonly offerName?: string;
  readonly orderNumber?: string;
  readonly planName?: string;
  readonly pretaxCost?: number;
  readonly publisherName?: string;
  readonly resourceGroup?: string;
  readonly resourceRate?: number;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly unitOfMeasure?: string;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** Result of listing marketplaces. */
export interface MarketplacesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Marketplace[];
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of listing Consumption operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties of a price sheet entry. */
export interface PriceSheetProperties {
  readonly billingPeriodId?: string;
  readonly currencyCode?: string;
  readonly includedQuantity?: number;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly offerId?: string;
  readonly partNumber?: string;
  readonly unitOfMeasure?: string;
  readonly unitPrice?: number;
}

/** The price sheet model. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult extends Resource {
  readonly properties?: PriceSheetModel;
}

/** The properties of a reservation detail. */
export interface ReservationDetailProperties {
  readonly instanceId?: string;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly totalReservedQuantity?: number;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** A reservation detail resource. */
export interface ReservationDetail extends Resource {
  readonly properties?: ReservationDetailProperties;
}

/** Result of listing reservation details. */
export interface ReservationDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationDetail[];
}

/** The properties of a reservation summary. */
export interface ReservationSummaryProperties {
  readonly avgUtilizationPercentage?: number;
  readonly maxUtilizationPercentage?: number;
  readonly minUtilizationPercentage?: number;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** A reservation summary resource. */
export interface ReservationSummary extends Resource {
  readonly properties?: ReservationSummaryProperties;
}

/** Result of listing reservation summaries. */
export interface ReservationSummariesListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationSummary[];
}

/** The properties of a reservation recommendation. */
export interface ReservationRecommendationProperties {
  readonly costWithNoReservedInstances?: number;
  readonly firstUsageDate?: string;
  readonly lookBackPeriod?: string;
  readonly meterId?: string;
  readonly netSavings?: number;
  readonly recommendedQuantity?: number;
  readonly scope?: string;
  readonly term?: string;
  readonly totalCostWithReservedInstances?: number;
}

/** A reservation recommendation resource. */
export interface ReservationRecommendation extends Resource {
  readonly location?: string;
  readonly sku?: string;
  readonly properties?: ReservationRecommendationProperties;
}

/** Result of listing reservation recommendations. */
export interface ReservationRecommendationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationRecommendation[];
}

/** The tag resource. */
export interface Tag {
  readonly key?: string;
}

/** The properties of the tags result. */
export interface TagProperties {
  readonly tags?: readonly Tag[];
}

/** A resource listing all tags. */
export interface TagsResult extends ProxyResource {
  readonly properties?: TagProperties;
}

/** The properties of a usage detail. */
export interface UsageDetailProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billableQuantity?: number;
  readonly billingPeriodId?: string;
  readonly chargesBilledSeparately?: boolean;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceLocation?: string;
  readonly instanceName?: string;
  readonly invoiceId?: string;
  readonly isEstimated?: boolean;
  readonly location?: string;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly offerId?: string;
  readonly partNumber?: string;
  readonly pretaxCost?: number;
  readonly product?: string;
  readonly resourceGuid?: string;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly usageEnd?: string;
  readonly usageQuantity?: number;
  readonly usageStart?: string;
}

/** A usage detail resource. */
export interface UsageDetail extends Resource {
  readonly properties?: UsageDetailProperties;
}

/** Result of listing usage details. */
export interface UsageDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageDetail[];
}

/** Paging options shared by the list operations. */
export interface PagingParams {
  readonly top?: number;
  readonly skipToken?: string;
}

/** Parameters accepted by {@link ConsumptionClient.getPriceSheet}. */
export interface PriceSheetParams extends PagingParams {
  readonly expand?: string;
}

/** Parameters accepted by {@link ConsumptionClient.listMarketplaces}. */
export interface MarketplacesParams extends PagingParams {
  readonly filter?: string;
}

/** Parameters accepted by {@link ConsumptionClient.listUsageDetails}. */
export interface UsageDetailsParams extends PagingParams {
  readonly expand?: string;
  readonly filter?: string;
  readonly apply?: string;
}

/** Constructor options for {@link ConsumptionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-01-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async OAuth2 access-token source; concurrent callers share one refresh. */
  tokenProvider?: () => string | Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a `Retry-After` delay in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}
