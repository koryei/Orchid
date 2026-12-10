/**
 * Zero-dependency TypeScript SDK for the Azure Consumption management API
 * (`apisguru-apis-azure.com-consumption-2018-06-30-swagger`).
 *
 * Access to balances, marketplaces, usage details, reservations, price sheets,
 * budgets, forecasts, tags, cost tags and aggregated cost for Azure Enterprise
 * Subscriptions, using only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BALANCES_BY_BILLING_PERIOD =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances";
const MARKETPLACES_BY_BILLING_PERIOD_ACCOUNT =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces";
const USAGE_DETAILS_BY_BILLING_PERIOD_ACCOUNT =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails";
const BALANCES_BY_ACCOUNT = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances";
const COST_TAGS = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags";
const MARKETPLACES_BY_ACCOUNT = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces";
const USAGE_DETAILS_BY_ACCOUNT = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails";
const MARKETPLACES_BY_BILLING_PERIOD_DEPARTMENT =
  "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces";
const USAGE_DETAILS_BY_BILLING_PERIOD_DEPARTMENT =
  "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails";
const MARKETPLACES_BY_DEPARTMENT = "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces";
const USAGE_DETAILS_BY_DEPARTMENT = "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails";
const MARKETPLACES_BY_BILLING_PERIOD_ENROLLMENT =
  "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces";
const USAGE_DETAILS_BY_BILLING_PERIOD_ENROLLMENT =
  "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails";
const MARKETPLACES_BY_ENROLLMENT = "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces";
const USAGE_DETAILS_BY_ENROLLMENT = "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails";
const RESERVATION_DETAILS_BY_ORDER =
  "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails";
const RESERVATION_SUMMARIES_BY_ORDER =
  "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries";
const RESERVATION_DETAILS_BY_ORDER_AND_RESERVATION =
  "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails";
const RESERVATION_SUMMARIES_BY_ORDER_AND_RESERVATION =
  "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries";
const OPERATIONS = "/providers/Microsoft.Consumption/operations";
const TAGS = "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags";
const AGGREGATED_COST_BY_BILLING_PERIOD =
  "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost";
const USAGE_DETAILS_BY_BILLING_PERIOD_MANAGEMENT_GROUP =
  "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails";
const AGGREGATED_COST_BY_MANAGEMENT_GROUP =
  "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost";
const USAGE_DETAILS_BY_MANAGEMENT_GROUP =
  "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/usageDetails";
const MARKETPLACES_BY_BILLING_PERIOD =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces";
const PRICE_SHEET_BY_BILLING_PERIOD =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default";
const USAGE_DETAILS_BY_BILLING_PERIOD =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails";
const BUDGETS = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets";
const BUDGETS_BY_NAME = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}";
const FORECASTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts";
const MARKETPLACES = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces";
const PRICE_SHEET = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default";
const RESERVATION_RECOMMENDATIONS = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations";
const USAGE_DETAILS = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails";
const BUDGETS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets";
const BUDGETS_BY_RESOURCE_GROUP_NAME =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}";

/** 100% of the operations defined in the Consumption OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BALANCES_BY_BILLING_PERIOD, operationId: "Balances_GetForBillingPeriodByBillingAccount" },
  {
    method: "GET",
    path: MARKETPLACES_BY_BILLING_PERIOD_ACCOUNT,
    operationId: "Marketplaces_ListForBillingPeriodByBillingAccount",
  },
  {
    method: "GET",
    path: USAGE_DETAILS_BY_BILLING_PERIOD_ACCOUNT,
    operationId: "UsageDetails_ListForBillingPeriodByBillingAccount",
  },
  { method: "GET", path: BALANCES_BY_ACCOUNT, operationId: "Balances_GetByBillingAccount" },
  { method: "GET", path: COST_TAGS, operationId: "CostTags_Get" },
  { method: "PUT", path: COST_TAGS, operationId: "CostTags_CreateOrUpdate" },
  { method: "GET", path: MARKETPLACES_BY_ACCOUNT, operationId: "Marketplaces_ListByBillingAccount" },
  { method: "GET", path: USAGE_DETAILS_BY_ACCOUNT, operationId: "UsageDetails_ListByBillingAccount" },
  {
    method: "GET",
    path: MARKETPLACES_BY_BILLING_PERIOD_DEPARTMENT,
    operationId: "Marketplaces_ListForBillingPeriodByDepartment",
  },
  {
    method: "GET",
    path: USAGE_DETAILS_BY_BILLING_PERIOD_DEPARTMENT,
    operationId: "UsageDetails_ListForBillingPeriodByDepartment",
  },
  { method: "GET", path: MARKETPLACES_BY_DEPARTMENT, operationId: "Marketplaces_ListByDepartment" },
  { method: "GET", path: USAGE_DETAILS_BY_DEPARTMENT, operationId: "UsageDetails_ListByDepartment" },
  {
    method: "GET",
    path: MARKETPLACES_BY_BILLING_PERIOD_ENROLLMENT,
    operationId: "Marketplaces_ListForBillingPeriodByEnrollmentAccount",
  },
  {
    method: "GET",
    path: USAGE_DETAILS_BY_BILLING_PERIOD_ENROLLMENT,
    operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount",
  },
  { method: "GET", path: MARKETPLACES_BY_ENROLLMENT, operationId: "Marketplaces_ListByEnrollmentAccount" },
  { method: "GET", path: USAGE_DETAILS_BY_ENROLLMENT, operationId: "UsageDetails_ListByEnrollmentAccount" },
  { method: "GET", path: RESERVATION_DETAILS_BY_ORDER, operationId: "ReservationsDetails_ListByReservationOrder" },
  {
    method: "GET",
    path: RESERVATION_SUMMARIES_BY_ORDER,
    operationId: "ReservationsSummaries_ListByReservationOrder",
  },
  {
    method: "GET",
    path: RESERVATION_DETAILS_BY_ORDER_AND_RESERVATION,
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: RESERVATION_SUMMARIES_BY_ORDER_AND_RESERVATION,
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
  },
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: TAGS, operationId: "Tags_Get" },
  {
    method: "GET",
    path: AGGREGATED_COST_BY_BILLING_PERIOD,
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
  },
  {
    method: "GET",
    path: USAGE_DETAILS_BY_BILLING_PERIOD_MANAGEMENT_GROUP,
    operationId: "UsageDetails_ListForBillingPeriodByManagementGroup",
  },
  { method: "GET", path: AGGREGATED_COST_BY_MANAGEMENT_GROUP, operationId: "AggregatedCost_GetByManagementGroup" },
  { method: "GET", path: USAGE_DETAILS_BY_MANAGEMENT_GROUP, operationId: "UsageDetails_ListByManagementGroup" },
  { method: "GET", path: MARKETPLACES_BY_BILLING_PERIOD, operationId: "Marketplaces_ListByBillingPeriod" },
  { method: "GET", path: PRICE_SHEET_BY_BILLING_PERIOD, operationId: "PriceSheet_GetByBillingPeriod" },
  { method: "GET", path: USAGE_DETAILS_BY_BILLING_PERIOD, operationId: "UsageDetails_ListByBillingPeriod" },
  { method: "GET", path: BUDGETS, operationId: "Budgets_List" },
  { method: "DELETE", path: BUDGETS_BY_NAME, operationId: "Budgets_Delete" },
  { method: "GET", path: BUDGETS_BY_NAME, operationId: "Budgets_Get" },
  { method: "PUT", path: BUDGETS_BY_NAME, operationId: "Budgets_CreateOrUpdate" },
  { method: "GET", path: FORECASTS, operationId: "Forecasts_List" },
  { method: "GET", path: MARKETPLACES, operationId: "Marketplaces_List" },
  { method: "GET", path: PRICE_SHEET, operationId: "PriceSheet_Get" },
  { method: "GET", path: RESERVATION_RECOMMENDATIONS, operationId: "ReservationRecommendations_List" },
  { method: "GET", path: USAGE_DETAILS, operationId: "UsageDetails_List" },
  { method: "GET", path: BUDGETS_BY_RESOURCE_GROUP, operationId: "Budgets_ListByResourceGroupName" },
  { method: "DELETE", path: BUDGETS_BY_RESOURCE_GROUP_NAME, operationId: "Budgets_DeleteByResourceGroupName" },
  { method: "GET", path: BUDGETS_BY_RESOURCE_GROUP_NAME, operationId: "Budgets_GetByResourceGroupName" },
  { method: "PUT", path: BUDGETS_BY_RESOURCE_GROUP_NAME, operationId: "Budgets_CreateOrUpdateByResourceGroupName" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base resource shape shared by Consumption resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Base proxy resource shape with an eTag. */
export interface ProxyResource {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Error details. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Adjustment or purchase line of a balance. */
export interface BalanceLine {
  readonly name?: string;
  readonly value?: number;
}

/** Balance properties. */
export interface BalanceProperties {
  readonly adjustmentDetails?: readonly BalanceLine[];
  readonly adjustments?: number;
  readonly azureMarketplaceServiceCharges?: number;
  readonly beginningBalance?: number;
  readonly billingFrequency?: string;
  readonly chargesBilledSeparately?: number;
  readonly currency?: string;
  readonly endingBalance?: number;
  readonly newPurchases?: number;
  readonly newPurchasesDetails?: readonly BalanceLine[];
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

/** Marketplace usage detail properties. */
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

/** A marketplace resource. */
export interface Marketplace extends Resource {
  readonly properties?: MarketplaceProperties;
}

/** Result of listing marketplaces. */
export interface MarketplacesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Marketplace[];
}

/** Meter details of a price sheet or usage detail. */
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

/** Usage detail properties. */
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

/** Cost tag key/value pair. */
export interface CostTagProperties {
  readonly key?: string;
}

/** Cost tags model. */
export interface CostTagsModel {
  readonly costTags?: readonly CostTagProperties[];
}

/** A cost tag resource. */
export interface CostTag extends ProxyResource {
  readonly properties?: CostTagsModel;
}

/** A tag key. */
export interface Tag {
  readonly key?: string;
}

/** Tag properties. */
export interface TagProperties {
  readonly tags?: readonly Tag[];
}

/** A resource listing all tags. */
export interface TagsResult extends ProxyResource {
  readonly properties?: TagProperties;
}

/** Reservation detail properties. */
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

/** Reservation summary properties. */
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

/** One Consumption REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of listing operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Management group aggregated cost properties. */
export interface ManagementGroupAggregatedCostProperties {
  readonly azureCharges?: number;
  readonly billingPeriodId?: string;
  readonly chargesBilledSeparately?: number;
  readonly children?: readonly ManagementGroupAggregatedCostResult[];
  readonly currency?: string;
  readonly marketplaceCharges?: number;
}

/** A management group aggregated cost resource. */
export interface ManagementGroupAggregatedCostResult extends Resource {
  readonly properties?: ManagementGroupAggregatedCostProperties;
}

/** Price sheet properties. */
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

/** Price sheet model. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult extends Resource {
  readonly properties?: PriceSheetModel;
}

/** Forecast confidence level. */
export interface ForecastConfidenceLevel {
  readonly bound?: string;
  readonly percentage?: number;
  readonly value?: number;
}

/** Forecast properties. */
export interface ForecastProperties {
  readonly charge?: number;
  readonly chargeType?: string;
  readonly confidenceLevels?: readonly ForecastConfidenceLevel[];
  readonly currency?: string;
  readonly grain?: string;
  readonly usageDate?: string;
}

/** A forecast resource. */
export interface Forecast extends Resource {
  readonly properties?: ForecastProperties;
}

/** Result of listing forecasts. */
export interface ForecastsListResult {
  readonly value?: readonly Forecast[];
}

/** Reservation recommendation properties. */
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

/** Resource attributes (location, sku). */
export interface ResourceAttributes {
  readonly location?: string;
  readonly sku?: string;
}

/** A reservation recommendation resource. */
export interface ReservationRecommendation extends Resource, ResourceAttributes {
  readonly properties?: ReservationRecommendationProperties;
}

/** Result of listing reservation recommendations. */
export interface ReservationRecommendationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationRecommendation[];
}

/** Budget time period. */
export interface BudgetTimePeriod {
  readonly endDate?: string;
  readonly startDate: string;
}

/** Current spend tracked for a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Budget filters. */
export interface Filters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
  readonly tags?: Readonly<Record<string, readonly string[]>>;
}

/** Budget notification. */
export interface Notification {
  readonly contactEmails: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled: boolean;
  readonly operator: string;
  readonly threshold: number;
}

/** Budget properties. */
export interface BudgetProperties {
  readonly amount?: number;
  readonly category?: string;
  readonly currentSpend?: CurrentSpend;
  readonly filters?: Filters;
  readonly notifications?: Readonly<Record<string, Notification>>;
  readonly timeGrain?: string;
  readonly timePeriod?: BudgetTimePeriod;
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

/** Single-flight OAuth token configuration. */
export interface OAuthRefreshOptions {
  /** Cached access token, if one is already available. */
  readonly token?: string;
  /**
   * Exchanges the refresh token for a new access token. Concurrent callers
   * share at most one in-flight invocation, so the identity provider is never
   * stampeded by parallel 401 responses.
   */
  readonly refresh: () => Promise<string>;
}

/** Constructor options for {@link ConsumptionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-30`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts, 401 re-auth and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to any single backoff delay in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Single-flight OAuth token source used for bearer auth and 401 re-auth. */
  oauth?: OAuthRefreshOptions;
  /** Injectable backoff timer, defaults to `setTimeout`. */
  sleep?: (ms: number) => Promise<void>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Common OData list query options supported by most Consumption operations. */
export interface ListQuery {
  readonly apply?: string;
  readonly expand?: string;
  readonly filter?: string;
  readonly skiptoken?: string;
  readonly top?: number;
}

/** Query options accepted by reservation summary operations. */
export interface ReservationSummariesQuery {
  readonly filter?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-30";
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled;
}

function toQuery(params: ListQuery): Record<string, QueryValue> {
  return {
    "$apply": params.apply,
    "$expand": params.expand,
    "$filter": params.filter,
    "$skiptoken": params.skiptoken,
    "$top": params.top,
  };
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Reject absolute URLs, protocol-relative paths and backslash tricks so a
 * request can never escape the configured API origin (SSRF).
 */
function assertSameOrigin(path: string, base: string): void {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || path.includes("\\") || path.includes("@")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const origin = new URL(base).origin;
  const resolved = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (resolved.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/** Fatal identity-provider failure: retrying the API call cannot help. */
class RefreshError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefreshError";
  }
}

/**
 * Typed client for the Azure Consumption management API.
 *
 * @example
 * const client = new ConsumptionClient({ token: process.env.AZURE_TOKEN });
 * const balances = await client.getBalanceForBillingPeriodByBillingAccount("123456", "201702");
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private refreshInFlight: Promise<string> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token ?? options.oauth?.token;
    this.refreshToken = options.oauth?.refresh;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.sleepFn = options.sleep ?? sleep;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Current bearer token, if any (never persisted outside this instance). */
  get currentToken(): string | undefined {
    return this.token;
  }

  /**
   * Single-flight OAuth refresh: every concurrent caller awaits the same
   * in-flight promise, so N racing 401 responses trigger exactly one exchange.
   */
  async refreshAccessToken(): Promise<string> {
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const refresh = this.refreshToken;
    if (!refresh) {
      throw new RefreshError("No OAuth refresh function configured");
    }
    const pending = (async (): Promise<string> => {
      try {
        const next = await refresh();
        if (typeof next !== "string" || next.length === 0) {
          throw new RefreshError("OAuth refresh returned an empty token");
        }
        this.token = next;
        return next;
      } catch (error) {
        if (error instanceof RefreshError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "OAuth refresh failed";
        throw new RefreshError(message);
      } finally {
        this.refreshInFlight = null;
      }
    })();
    this.refreshInFlight = pending;
    return pending;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    assertSameOrigin(path, base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../balances` - balances for a billing period and billing account. */
  async getBalanceForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    options: RequestOptions = {}
  ): Promise<Balance> {
    const path = fillPath(BALANCES_BY_BILLING_PERIOD, { billingAccountId, billingPeriodName });
    return this.send<Balance>("GET", path, { signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and billing account. */
  async listMarketplacesForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_BILLING_PERIOD_ACCOUNT, { billingAccountId, billingPeriodName });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a billing period and billing account. */
  async listUsageDetailsForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_BILLING_PERIOD_ACCOUNT, { billingAccountId, billingPeriodName });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../balances` - balances for a billing account. */
  async getBalanceByBillingAccount(
    billingAccountId: string,
    options: RequestOptions = {}
  ): Promise<Balance> {
    const path = fillPath(BALANCES_BY_ACCOUNT, { billingAccountId });
    return this.send<Balance>("GET", path, { signal: options.signal });
  }

  /** `GET .../costTags` - cost tags for a billing account. */
  async getCostTags(billingAccountId: string, options: RequestOptions = {}): Promise<CostTag> {
    const path = fillPath(COST_TAGS, { billingAccountId });
    return this.send<CostTag>("GET", path, { signal: options.signal });
  }

  /** `PUT .../costTags` - create or update cost tags for a billing account. */
  async createOrUpdateCostTags(
    billingAccountId: string,
    body: CostTag,
    options: RequestOptions = {}
  ): Promise<CostTag> {
    const path = fillPath(COST_TAGS, { billingAccountId });
    return this.send<CostTag>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for a billing account. */
  async listMarketplacesByBillingAccount(
    billingAccountId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_ACCOUNT, { billingAccountId });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a billing account. */
  async listUsageDetailsByBillingAccount(
    billingAccountId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_ACCOUNT, { billingAccountId });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and department. */
  async listMarketplacesForBillingPeriodByDepartment(
    departmentId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_BILLING_PERIOD_DEPARTMENT, { departmentId, billingPeriodName });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a billing period and department. */
  async listUsageDetailsForBillingPeriodByDepartment(
    departmentId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_BILLING_PERIOD_DEPARTMENT, { departmentId, billingPeriodName });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for a department. */
  async listMarketplacesByDepartment(
    departmentId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_DEPARTMENT, { departmentId });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a department. */
  async listUsageDetailsByDepartment(
    departmentId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_DEPARTMENT, { departmentId });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and enrollment account. */
  async listMarketplacesForBillingPeriodByEnrollmentAccount(
    enrollmentAccountId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_BILLING_PERIOD_ENROLLMENT, { enrollmentAccountId, billingPeriodName });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a billing period and enrollment account. */
  async listUsageDetailsForBillingPeriodByEnrollmentAccount(
    enrollmentAccountId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_BILLING_PERIOD_ENROLLMENT, { enrollmentAccountId, billingPeriodName });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for an enrollment account. */
  async listMarketplacesByEnrollmentAccount(
    enrollmentAccountId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_ENROLLMENT, { enrollmentAccountId });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for an enrollment account. */
  async listUsageDetailsByEnrollmentAccount(
    enrollmentAccountId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_ENROLLMENT, { enrollmentAccountId });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../reservationDetails` - reservation details for a reservation order. */
  async listReservationDetailsByReservationOrder(
    reservationOrderId: string,
    filter: string,
    options: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    const path = fillPath(RESERVATION_DETAILS_BY_ORDER, { reservationOrderId });
    return this.send<ReservationDetailsListResult>("GET", path, {
      query: { "$filter": filter },
      signal: options.signal,
    });
  }

  /** `GET .../reservationSummaries` - reservation summaries for a reservation order. */
  async listReservationSummariesByReservationOrder(
    reservationOrderId: string,
    grain: string,
    params: ReservationSummariesQuery = {},
    options: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    const path = fillPath(RESERVATION_SUMMARIES_BY_ORDER, { reservationOrderId });
    return this.send<ReservationSummariesListResult>("GET", path, {
      query: { grain, "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../reservationDetails` - reservation details for an order and reservation. */
  async listReservationDetailsByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    filter: string,
    options: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    const path = fillPath(RESERVATION_DETAILS_BY_ORDER_AND_RESERVATION, { reservationOrderId, reservationId });
    return this.send<ReservationDetailsListResult>("GET", path, {
      query: { "$filter": filter },
      signal: options.signal,
    });
  }

  /** `GET .../reservationSummaries` - reservation summaries for an order and reservation. */
  async listReservationSummariesByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    grain: string,
    params: ReservationSummariesQuery = {},
    options: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    const path = fillPath(RESERVATION_SUMMARIES_BY_ORDER_AND_RESERVATION, { reservationOrderId, reservationId });
    return this.send<ReservationSummariesListResult>("GET", path, {
      query: { grain, "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /providers/Microsoft.Consumption/operations` - available REST API operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", OPERATIONS, { signal: options.signal });
  }

  /** `GET .../tags` - all available tag keys for a billing account. */
  async getTags(billingAccountId: string, options: RequestOptions = {}): Promise<TagsResult> {
    const path = fillPath(TAGS, { billingAccountId });
    return this.send<TagsResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../aggregatedcost` - aggregate cost by billing period for a management group. */
  async getAggregatedCostForBillingPeriodByManagementGroup(
    managementGroupId: string,
    billingPeriodName: string,
    options: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    const path = fillPath(AGGREGATED_COST_BY_BILLING_PERIOD, { managementGroupId, billingPeriodName });
    return this.send<ManagementGroupAggregatedCostResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a billing period and management group. */
  async listUsageDetailsForBillingPeriodByManagementGroup(
    managementGroupId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_BILLING_PERIOD_MANAGEMENT_GROUP, { managementGroupId, billingPeriodName });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../aggregatedcost` - aggregate cost for a management group. */
  async getAggregatedCostByManagementGroup(
    managementGroupId: string,
    options: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    const path = fillPath(AGGREGATED_COST_BY_MANAGEMENT_GROUP, { managementGroupId });
    return this.send<ManagementGroupAggregatedCostResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../usageDetails` - usage details for a management group. */
  async listUsageDetailsByManagementGroup(
    managementGroupId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_MANAGEMENT_GROUP, { managementGroupId });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and subscription. */
  async listMarketplacesByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES_BY_BILLING_PERIOD, { subscriptionId, billingPeriodName });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../pricesheets/default` - price sheet for a subscription and billing period. */
  async getPriceSheetByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params: { expand?: string; skiptoken?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    const path = fillPath(PRICE_SHEET_BY_BILLING_PERIOD, { subscriptionId, billingPeriodName });
    return this.send<PriceSheetResult>("GET", path, {
      query: { "$expand": params.expand, "$skiptoken": params.skiptoken, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `GET .../usageDetails` - usage details for a subscription and billing period. */
  async listUsageDetailsByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS_BY_BILLING_PERIOD, { subscriptionId, billingPeriodName });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../budgets` - all budgets for a subscription. */
  async listBudgets(subscriptionId: string, options: RequestOptions = {}): Promise<BudgetsListResult> {
    const path = fillPath(BUDGETS, { subscriptionId });
    return this.send<BudgetsListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../budgets/{budgetName}` - delete a subscription budget. */
  async deleteBudget(subscriptionId: string, budgetName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(BUDGETS_BY_NAME, { subscriptionId, budgetName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../budgets/{budgetName}` - get a subscription budget by name. */
  async getBudget(subscriptionId: string, budgetName: string, options: RequestOptions = {}): Promise<Budget> {
    const path = fillPath(BUDGETS_BY_NAME, { subscriptionId, budgetName });
    return this.send<Budget>("GET", path, { signal: options.signal });
  }

  /** `PUT .../budgets/{budgetName}` - create or update a subscription budget. */
  async createOrUpdateBudget(
    subscriptionId: string,
    budgetName: string,
    body: Budget,
    options: RequestOptions = {}
  ): Promise<Budget> {
    const path = fillPath(BUDGETS_BY_NAME, { subscriptionId, budgetName });
    return this.send<Budget>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../forecasts` - forecast charges by subscription. */
  async listForecasts(
    subscriptionId: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ForecastsListResult> {
    const path = fillPath(FORECASTS, { subscriptionId });
    return this.send<ForecastsListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../marketplaces` - marketplaces for a subscription. */
  async listMarketplaces(
    subscriptionId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    const path = fillPath(MARKETPLACES, { subscriptionId });
    return this.send<MarketplacesListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../pricesheets/default` - price sheet for a subscription. */
  async getPriceSheet(
    subscriptionId: string,
    params: { expand?: string; skiptoken?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    const path = fillPath(PRICE_SHEET, { subscriptionId });
    return this.send<PriceSheetResult>("GET", path, {
      query: { "$expand": params.expand, "$skiptoken": params.skiptoken, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `GET .../reservationRecommendations` - reserved instance purchase recommendations. */
  async listReservationRecommendations(
    subscriptionId: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ReservationRecommendationsListResult> {
    const path = fillPath(RESERVATION_RECOMMENDATIONS, { subscriptionId });
    return this.send<ReservationRecommendationsListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../usageDetails` - usage details for a subscription. */
  async listUsageDetails(
    subscriptionId: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(USAGE_DETAILS, { subscriptionId });
    return this.send<UsageDetailsListResult>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET .../budgets` - all budgets for a resource group. */
  async listBudgetsByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<BudgetsListResult> {
    const path = fillPath(BUDGETS_BY_RESOURCE_GROUP, { subscriptionId, resourceGroupName });
    return this.send<BudgetsListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../budgets/{budgetName}` - delete a resource group budget. */
  async deleteBudgetByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    budgetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(BUDGETS_BY_RESOURCE_GROUP_NAME, { subscriptionId, resourceGroupName, budgetName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../budgets/{budgetName}` - get a resource group budget by name. */
  async getBudgetByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    budgetName: string,
    options: RequestOptions = {}
  ): Promise<Budget> {
    const path = fillPath(BUDGETS_BY_RESOURCE_GROUP_NAME, { subscriptionId, resourceGroupName, budgetName });
    return this.send<Budget>("GET", path, { signal: options.signal });
  }

  /** `PUT .../budgets/{budgetName}` - create or update a resource group budget. */
  async createOrUpdateBudgetByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    budgetName: string,
    body: Budget,
    options: RequestOptions = {}
  ): Promise<Budget> {
    const path = fillPath(BUDGETS_BY_RESOURCE_GROUP_NAME, { subscriptionId, resourceGroupName, budgetName });
    return this.send<Budget>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;
    let reauthenticated = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401 && this.refreshToken && !reauthenticated && attempt < this.maxRetries) {
          reauthenticated = true;
          await this.refreshAccessToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await this.sleepFn(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof RefreshError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${path}`);
        }
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await this.sleepFn(this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
        }
        if (attempt < this.maxRetries) {
          await this.sleepFn(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? 0 : Number(header.trim());
    const backoff =
      Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : this.baseDelayMs * 2 ** attempt;
    return Math.min(backoff, this.maxRetryDelayMs);
  }
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
