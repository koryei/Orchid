/**
 * Zero-dependency TypeScript SDK for the Azure Consumption management API
 * (`apisguru-apis-azure.com-consumption-2018-06-30-swagger`).
 *
 * Access to balances, marketplaces, usage details, reservations, price sheets,
 * budgets, forecasts, tags, cost tags and aggregated cost for Azure Enterprise
 * Subscriptions, using only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

import {
  assertHeaderName,
  assertHeaderValue,
  assertPathParam,
  assertSafeInput,
  redact,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const C = "/providers/Microsoft.Consumption/";
const P = "/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}";
const ACCOUNT = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const DEPARTMENT = "/providers/Microsoft.Billing/departments/{departmentId}";
const ENROLLMENT = "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}";
const ORDER = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const GROUP = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const SUB = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = "/resourceGroups/{resourceGroupName}";

const BALANCES_BY_BILLING_PERIOD = ACCOUNT + P + C + "balances";
const MARKETPLACES_BY_BILLING_PERIOD_ACCOUNT = ACCOUNT + P + C + "marketplaces";
const USAGE_DETAILS_BY_BILLING_PERIOD_ACCOUNT = ACCOUNT + P + C + "usageDetails";
const BALANCES_BY_ACCOUNT = ACCOUNT + C + "balances";
const COST_TAGS = ACCOUNT + C + "costTags";
const MARKETPLACES_BY_ACCOUNT = ACCOUNT + C + "marketplaces";
const USAGE_DETAILS_BY_ACCOUNT = ACCOUNT + C + "usageDetails";
const MARKETPLACES_BY_BILLING_PERIOD_DEPARTMENT = DEPARTMENT + P + C + "marketplaces";
const USAGE_DETAILS_BY_BILLING_PERIOD_DEPARTMENT = DEPARTMENT + P + C + "usageDetails";
const MARKETPLACES_BY_DEPARTMENT = DEPARTMENT + C + "marketplaces";
const USAGE_DETAILS_BY_DEPARTMENT = DEPARTMENT + C + "usageDetails";
const MARKETPLACES_BY_BILLING_PERIOD_ENROLLMENT = ENROLLMENT + P + C + "marketplaces";
const USAGE_DETAILS_BY_BILLING_PERIOD_ENROLLMENT = ENROLLMENT + P + C + "usageDetails";
const MARKETPLACES_BY_ENROLLMENT = ENROLLMENT + C + "marketplaces";
const USAGE_DETAILS_BY_ENROLLMENT = ENROLLMENT + C + "usageDetails";
const RESERVATION_PAIR = ORDER + "/reservations/{reservationId}";
const RESERVATION_DETAILS_BY_ORDER = ORDER + C + "reservationDetails";
const RESERVATION_SUMMARIES_BY_ORDER = ORDER + C + "reservationSummaries";
const RESERVATION_DETAILS_BY_ORDER_AND_RESERVATION = RESERVATION_PAIR + C + "reservationDetails";
const RESERVATION_SUMMARIES_BY_ORDER_AND_RESERVATION = RESERVATION_PAIR + C + "reservationSummaries";
const OPERATIONS = C + "operations";
const TAGS = "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}" + C + "tags";
const AGGREGATED_COST_BY_BILLING_PERIOD = GROUP + P + "/Microsoft.Consumption/aggregatedcost";
const USAGE_DETAILS_BY_BILLING_PERIOD_MANAGEMENT_GROUP = GROUP + P + C + "usageDetails";
const AGGREGATED_COST_BY_MANAGEMENT_GROUP = GROUP + C + "aggregatedcost";
const USAGE_DETAILS_BY_MANAGEMENT_GROUP = GROUP + C + "usageDetails";
const MARKETPLACES_BY_BILLING_PERIOD = SUB + P + C + "marketplaces";
const PRICE_SHEET_BY_BILLING_PERIOD = SUB + P + C + "pricesheets/default";
const USAGE_DETAILS_BY_BILLING_PERIOD = SUB + P + C + "usageDetails";
const BUDGETS = SUB + C + "budgets";
const BUDGETS_BY_NAME = BUDGETS + "/{budgetName}";
const MARKETPLACES = SUB + C + "marketplaces";
const PRICE_SHEET = SUB + C + "pricesheets/default";
const USAGE_DETAILS = SUB + C + "usageDetails";
const FORECASTS = SUB + C + "forecasts";
const RESERVATION_RECOMMENDATIONS = SUB + C + "reservationRecommendations";
const RESOURCE_GROUP_BUDGETS = SUB + RESOURCE_GROUP + C + "budgets";
const RESOURCE_GROUP_BUDGET_BY_NAME = RESOURCE_GROUP_BUDGETS + "/{budgetName}";

/** One path plus every `[method, operationId]` served by it. */
type Route = readonly [string, readonly (readonly [string, string])[]];

/**
 * Route table in first-appearance order. `SDK_ENDPOINTS` is flattened from it,
 * so the public manifest and the client can never drift apart.
 */
const ROUTES: readonly Route[] = [
  [BALANCES_BY_BILLING_PERIOD, [["GET", "Balances_GetForBillingPeriodByBillingAccount"]]],
  [MARKETPLACES_BY_BILLING_PERIOD_ACCOUNT, [["GET", "Marketplaces_ListForBillingPeriodByBillingAccount"]]],
  [USAGE_DETAILS_BY_BILLING_PERIOD_ACCOUNT, [["GET", "UsageDetails_ListForBillingPeriodByBillingAccount"]]],
  [BALANCES_BY_ACCOUNT, [["GET", "Balances_GetByBillingAccount"]]],
  [COST_TAGS, [["GET", "CostTags_Get"], ["PUT", "CostTags_CreateOrUpdate"]]],
  [MARKETPLACES_BY_ACCOUNT, [["GET", "Marketplaces_ListByBillingAccount"]]],
  [USAGE_DETAILS_BY_ACCOUNT, [["GET", "UsageDetails_ListByBillingAccount"]]],
  [MARKETPLACES_BY_BILLING_PERIOD_DEPARTMENT, [["GET", "Marketplaces_ListForBillingPeriodByDepartment"]]],
  [USAGE_DETAILS_BY_BILLING_PERIOD_DEPARTMENT, [["GET", "UsageDetails_ListForBillingPeriodByDepartment"]]],
  [MARKETPLACES_BY_DEPARTMENT, [["GET", "Marketplaces_ListByDepartment"]]],
  [USAGE_DETAILS_BY_DEPARTMENT, [["GET", "UsageDetails_ListByDepartment"]]],
  [MARKETPLACES_BY_BILLING_PERIOD_ENROLLMENT, [["GET", "Marketplaces_ListForBillingPeriodByEnrollmentAccount"]]],
  [USAGE_DETAILS_BY_BILLING_PERIOD_ENROLLMENT, [["GET", "UsageDetails_ListForBillingPeriodByEnrollmentAccount"]]],
  [MARKETPLACES_BY_ENROLLMENT, [["GET", "Marketplaces_ListByEnrollmentAccount"]]],
  [USAGE_DETAILS_BY_ENROLLMENT, [["GET", "UsageDetails_ListByEnrollmentAccount"]]],
  [RESERVATION_DETAILS_BY_ORDER, [["GET", "ReservationsDetails_ListByReservationOrder"]]],
  [RESERVATION_SUMMARIES_BY_ORDER, [["GET", "ReservationsSummaries_ListByReservationOrder"]]],
  [RESERVATION_DETAILS_BY_ORDER_AND_RESERVATION, [["GET", "ReservationsDetails_ListByReservationOrderAndReservation"]]],
  [RESERVATION_SUMMARIES_BY_ORDER_AND_RESERVATION, [["GET", "ReservationsSummaries_ListByReservationOrderAndReservation"]]],
  [OPERATIONS, [["GET", "Operations_List"]]],
  [TAGS, [["GET", "Tags_Get"]]],
  [AGGREGATED_COST_BY_BILLING_PERIOD, [["GET", "AggregatedCost_GetForBillingPeriodByManagementGroup"]]],
  [USAGE_DETAILS_BY_BILLING_PERIOD_MANAGEMENT_GROUP, [["GET", "UsageDetails_ListForBillingPeriodByManagementGroup"]]],
  [AGGREGATED_COST_BY_MANAGEMENT_GROUP, [["GET", "AggregatedCost_GetByManagementGroup"]]],
  [USAGE_DETAILS_BY_MANAGEMENT_GROUP, [["GET", "UsageDetails_ListByManagementGroup"]]],
  [MARKETPLACES_BY_BILLING_PERIOD, [["GET", "Marketplaces_ListByBillingPeriod"]]],
  [PRICE_SHEET_BY_BILLING_PERIOD, [["GET", "PriceSheet_GetByBillingPeriod"]]],
  [USAGE_DETAILS_BY_BILLING_PERIOD, [["GET", "UsageDetails_ListByBillingPeriod"]]],
  [BUDGETS, [["GET", "Budgets_List"]]],
  [BUDGETS_BY_NAME, [["DELETE", "Budgets_Delete"], ["GET", "Budgets_Get"], ["PUT", "Budgets_CreateOrUpdate"]]],
  [FORECASTS, [["GET", "Forecasts_List"]]],
  [MARKETPLACES, [["GET", "Marketplaces_List"]]],
  [PRICE_SHEET, [["GET", "PriceSheet_Get"]]],
  [RESERVATION_RECOMMENDATIONS, [["GET", "ReservationRecommendations_List"]]],
  [USAGE_DETAILS, [["GET", "UsageDetails_List"]]],
  [RESOURCE_GROUP_BUDGETS, [["GET", "Budgets_ListByResourceGroupName"]]],
  [
    RESOURCE_GROUP_BUDGET_BY_NAME,
    [
      ["DELETE", "Budgets_DeleteByResourceGroupName"],
      ["GET", "Budgets_GetByResourceGroupName"],
      ["PUT", "Budgets_CreateOrUpdateByResourceGroupName"],
    ],
  ],
];

/** 100% of the operations defined in the Consumption OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.flatMap(([path, operations]) =>
  operations.map(([method, operationId]) => ({ method, path, operationId }))
);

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

/** Paged price sheet query options. */
export interface PageQuery {
  readonly expand?: string;
  readonly skiptoken?: string;
  readonly top?: number;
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

/** Path template parameters keyed by template placeholder name. */
type PathParams = Readonly<Record<string, string | undefined>>;

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertPathParam(key, value));
  });
}

/** Map any subset of OData query options onto their `$`-prefixed wire names. */
function toQuery(params: ListQuery = {}): Record<string, QueryValue> {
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
  const resolved = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (resolved.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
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
  private t: string | undefined;
  private readonly rt: (() => Promise<string>) | undefined;
  private rf: Promise<string> | null = null;
  private readonly h: Readonly<Record<string, string>>;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly md: number;
  private readonly sl: (ms: number) => Promise<void>;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2018-06-30";
    this.t = options.token ?? options.oauth?.token;
    this.rt = options.oauth?.refresh;
    this.h = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.md = options.maxRetryDelayMs ?? 2_000;
    this.sl =
      options.sleep ??
      ((ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        }));
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Current bearer token, if any (never persisted outside this instance). */
  get currentToken(): string | undefined {
    return this.t;
  }

  /**
   * Single-flight OAuth refresh: every concurrent caller awaits the same
   * in-flight promise, so N racing 401 responses trigger exactly one exchange.
   */
  async refreshAccessToken(): Promise<string> {
    if (this.rf !== null) {
      return this.rf;
    }
    const refresh = this.rt;
    if (!refresh) {
      throw new ApiError("No OAuth refresh function configured", 0, undefined);
    }
    this.rf = (async (): Promise<string> => {
      try {
        const next = await refresh();
        if (typeof next !== "string" || next.length === 0) {
          throw new ApiError("OAuth refresh returned an empty token", 0, undefined);
        }
        this.t = next;
        return next;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        throw new ApiError(error instanceof Error ? redact(error.message) : "OAuth refresh failed", 0, undefined);
      } finally {
        this.rf = null;
      }
    })();
    return this.rf;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    assertSameOrigin(path, base);
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** Fill a path template and issue one request, returning the parsed payload. */
  private async rpc<T>(
    template: string,
    params: PathParams,
    options?: RequestOptions,
    query?: Record<string, QueryValue>,
    body?: unknown,
    method = "GET"
  ): Promise<T> {
    return (await this.sendRaw(method, fillPath(template, params), query, body, options?.signal)) as T;
  }

  /** `GET .../balances` - balances for a billing period and billing account. */
  getBalanceForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    options?: RequestOptions
  ): Promise<Balance> {
    return this.rpc(BALANCES_BY_BILLING_PERIOD, { billingAccountId, billingPeriodName }, options);
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and billing account. */
  listMarketplacesForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_BILLING_PERIOD_ACCOUNT, { billingAccountId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a billing period and billing account. */
  listUsageDetailsForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_BILLING_PERIOD_ACCOUNT, { billingAccountId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../balances` - balances for a billing account. */
  getBalanceByBillingAccount(billingAccountId: string, options?: RequestOptions): Promise<Balance> {
    return this.rpc(BALANCES_BY_ACCOUNT, { billingAccountId }, options);
  }

  /** `GET .../costTags` - cost tags for a billing account. */
  getCostTags(billingAccountId: string, options?: RequestOptions): Promise<CostTag> {
    return this.rpc(COST_TAGS, { billingAccountId }, options);
  }

  /** `PUT .../costTags` - create or update cost tags for a billing account. */
  createOrUpdateCostTags(billingAccountId: string, body: CostTag, options?: RequestOptions): Promise<CostTag> {
    return this.rpc(COST_TAGS, { billingAccountId }, options, undefined, body, "PUT");
  }

  /** `GET .../marketplaces` - marketplaces for a billing account. */
  listMarketplacesByBillingAccount(
    billingAccountId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_ACCOUNT, { billingAccountId }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a billing account. */
  listUsageDetailsByBillingAccount(
    billingAccountId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_ACCOUNT, { billingAccountId }, options, toQuery(params));
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and department. */
  listMarketplacesForBillingPeriodByDepartment(
    departmentId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_BILLING_PERIOD_DEPARTMENT, { departmentId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a billing period and department. */
  listUsageDetailsForBillingPeriodByDepartment(
    departmentId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_BILLING_PERIOD_DEPARTMENT, { departmentId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../marketplaces` - marketplaces for a department. */
  listMarketplacesByDepartment(
    departmentId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_DEPARTMENT, { departmentId }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a department. */
  listUsageDetailsByDepartment(
    departmentId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_DEPARTMENT, { departmentId }, options, toQuery(params));
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and enrollment account. */
  listMarketplacesForBillingPeriodByEnrollmentAccount(
    enrollmentAccountId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_BILLING_PERIOD_ENROLLMENT, { enrollmentAccountId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a billing period and enrollment account. */
  listUsageDetailsForBillingPeriodByEnrollmentAccount(
    enrollmentAccountId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_BILLING_PERIOD_ENROLLMENT, { enrollmentAccountId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../marketplaces` - marketplaces for an enrollment account. */
  listMarketplacesByEnrollmentAccount(
    enrollmentAccountId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_ENROLLMENT, { enrollmentAccountId }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for an enrollment account. */
  listUsageDetailsByEnrollmentAccount(
    enrollmentAccountId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_ENROLLMENT, { enrollmentAccountId }, options, toQuery(params));
  }

  /** `GET .../reservationDetails` - reservation details for a reservation order. */
  listReservationDetailsByReservationOrder(
    reservationOrderId: string,
    filter: string,
    options?: RequestOptions
  ): Promise<ReservationDetailsListResult> {
    return this.rpc(RESERVATION_DETAILS_BY_ORDER, { reservationOrderId }, options, { "$filter": filter });
  }

  /** `GET .../reservationSummaries` - reservation summaries for a reservation order. */
  listReservationSummariesByReservationOrder(
    reservationOrderId: string,
    grain: string,
    params?: ReservationSummariesQuery,
    options?: RequestOptions
  ): Promise<ReservationSummariesListResult> {
    return this.rpc(RESERVATION_SUMMARIES_BY_ORDER, { reservationOrderId }, options, {
      grain,
      "$filter": params?.filter,
    });
  }

  /** `GET .../reservationDetails` - reservation details for an order and reservation. */
  listReservationDetailsByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    filter: string,
    options?: RequestOptions
  ): Promise<ReservationDetailsListResult> {
    return this.rpc(
      RESERVATION_DETAILS_BY_ORDER_AND_RESERVATION,
      { reservationOrderId, reservationId },
      options,
      { "$filter": filter }
    );
  }

  /** `GET .../reservationSummaries` - reservation summaries for an order and reservation. */
  listReservationSummariesByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    grain: string,
    params?: ReservationSummariesQuery,
    options?: RequestOptions
  ): Promise<ReservationSummariesListResult> {
    return this.rpc(
      RESERVATION_SUMMARIES_BY_ORDER_AND_RESERVATION,
      { reservationOrderId, reservationId },
      options,
      { grain, "$filter": params?.filter }
    );
  }

  /** `GET /providers/Microsoft.Consumption/operations` - available REST API operations. */
  listOperations(options?: RequestOptions): Promise<OperationListResult> {
    return this.rpc(OPERATIONS, {}, options);
  }

  /** `GET .../tags` - all available tag keys for a billing account. */
  getTags(billingAccountId: string, options?: RequestOptions): Promise<TagsResult> {
    return this.rpc(TAGS, { billingAccountId }, options);
  }

  /** `GET .../aggregatedcost` - aggregate cost by billing period for a management group. */
  getAggregatedCostForBillingPeriodByManagementGroup(
    managementGroupId: string,
    billingPeriodName: string,
    options?: RequestOptions
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.rpc(AGGREGATED_COST_BY_BILLING_PERIOD, { managementGroupId, billingPeriodName }, options);
  }

  /** `GET .../usageDetails` - usage details for a billing period and management group. */
  listUsageDetailsForBillingPeriodByManagementGroup(
    managementGroupId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_BILLING_PERIOD_MANAGEMENT_GROUP, { managementGroupId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../aggregatedcost` - aggregate cost for a management group. */
  getAggregatedCostByManagementGroup(
    managementGroupId: string,
    options?: RequestOptions
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.rpc(AGGREGATED_COST_BY_MANAGEMENT_GROUP, { managementGroupId }, options);
  }

  /** `GET .../usageDetails` - usage details for a management group. */
  listUsageDetailsByManagementGroup(
    managementGroupId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_MANAGEMENT_GROUP, { managementGroupId }, options, toQuery(params));
  }

  /** `GET .../marketplaces` - marketplaces for a billing period and subscription. */
  listMarketplacesByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES_BY_BILLING_PERIOD, { subscriptionId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../pricesheets/default` - price sheet for a subscription and billing period. */
  getPriceSheetByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params?: PageQuery,
    options?: RequestOptions
  ): Promise<PriceSheetResult> {
    return this.rpc(PRICE_SHEET_BY_BILLING_PERIOD, { subscriptionId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a subscription and billing period. */
  listUsageDetailsByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS_BY_BILLING_PERIOD, { subscriptionId, billingPeriodName }, options, toQuery(params));
  }

  /** `GET .../budgets` - all budgets for a subscription. */
  listBudgets(subscriptionId: string, options?: RequestOptions): Promise<BudgetsListResult> {
    return this.rpc(BUDGETS, { subscriptionId }, options);
  }

  /** `DELETE .../budgets/{budgetName}` - delete a subscription budget. */
  async deleteBudget(subscriptionId: string, budgetName: string, options?: RequestOptions): Promise<void> {
    await this.rpc(BUDGETS_BY_NAME, { subscriptionId, budgetName }, options, undefined, undefined, "DELETE");
  }

  /** `GET .../budgets/{budgetName}` - get a subscription budget by name. */
  getBudget(subscriptionId: string, budgetName: string, options?: RequestOptions): Promise<Budget> {
    return this.rpc(BUDGETS_BY_NAME, { subscriptionId, budgetName }, options);
  }

  /** `PUT .../budgets/{budgetName}` - create or update a subscription budget. */
  createOrUpdateBudget(
    subscriptionId: string,
    budgetName: string,
    body: Budget,
    options?: RequestOptions
  ): Promise<Budget> {
    return this.rpc(BUDGETS_BY_NAME, { subscriptionId, budgetName }, options, undefined, body, "PUT");
  }

  /** `GET .../forecasts` - forecast charges by subscription. */
  listForecasts(
    subscriptionId: string,
    params?: { filter?: string },
    options?: RequestOptions
  ): Promise<ForecastsListResult> {
    return this.rpc(FORECASTS, { subscriptionId }, options, toQuery(params));
  }

  /** `GET .../marketplaces` - marketplaces for a subscription. */
  listMarketplaces(
    subscriptionId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<MarketplacesListResult> {
    return this.rpc(MARKETPLACES, { subscriptionId }, options, toQuery(params));
  }

  /** `GET .../pricesheets/default` - price sheet for a subscription. */
  getPriceSheet(subscriptionId: string, params?: PageQuery, options?: RequestOptions): Promise<PriceSheetResult> {
    return this.rpc(PRICE_SHEET, { subscriptionId }, options, toQuery(params));
  }

  /** `GET .../reservationRecommendations` - reserved instance purchase recommendations. */
  listReservationRecommendations(
    subscriptionId: string,
    params?: { filter?: string },
    options?: RequestOptions
  ): Promise<ReservationRecommendationsListResult> {
    return this.rpc(RESERVATION_RECOMMENDATIONS, { subscriptionId }, options, toQuery(params));
  }

  /** `GET .../usageDetails` - usage details for a subscription. */
  listUsageDetails(
    subscriptionId: string,
    params?: ListQuery,
    options?: RequestOptions
  ): Promise<UsageDetailsListResult> {
    return this.rpc(USAGE_DETAILS, { subscriptionId }, options, toQuery(params));
  }

  /** `GET .../budgets` - all budgets for a resource group. */
  listBudgetsByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<BudgetsListResult> {
    return this.rpc(RESOURCE_GROUP_BUDGETS, { subscriptionId, resourceGroupName }, options);
  }

  /** `DELETE .../budgets/{budgetName}` - delete a resource group budget. */
  async deleteBudgetByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    budgetName: string,
    options?: RequestOptions
  ): Promise<void> {
    await this.rpc(
      RESOURCE_GROUP_BUDGET_BY_NAME,
      { subscriptionId, resourceGroupName, budgetName },
      options,
      undefined,
      undefined,
      "DELETE"
    );
  }

  /** `GET .../budgets/{budgetName}` - get a resource group budget by name. */
  getBudgetByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    budgetName: string,
    options?: RequestOptions
  ): Promise<Budget> {
    return this.rpc(RESOURCE_GROUP_BUDGET_BY_NAME, { subscriptionId, resourceGroupName, budgetName }, options);
  }

  /** `PUT .../budgets/{budgetName}` - create or update a resource group budget. */
  createOrUpdateBudgetByResourceGroupName(
    subscriptionId: string,
    resourceGroupName: string,
    budgetName: string,
    body: Budget,
    options?: RequestOptions
  ): Promise<Budget> {
    return this.rpc(
      RESOURCE_GROUP_BUDGET_BY_NAME,
      { subscriptionId, resourceGroupName, budgetName },
      options,
      undefined,
      body,
      "PUT"
    );
  }

  private async sendRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    if (body !== undefined) {
      assertSafeInput(body);
    }
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;
    let reauthenticated = false;

    for (let attempt = 0; attempt <= this.mr; attempt += 1) {
      if (signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.to);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(assertHeaderName(key), assertHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.t !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(this.t)}`);
        }

        const response = await this.f(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        const status = response.status;

        if (response.ok) {
          return parsed;
        }
        if (status === 401 && this.rt && !reauthenticated && attempt < this.mr) {
          reauthenticated = true;
          await this.refreshAccessToken();
          continue;
        }
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.mr) {
          const header = response.headers.get("Retry-After");
          const seconds = header === null ? 0 : Number(header.trim());
          const backoff = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : this.bd * 2 ** attempt;
          await this.sl(Math.min(backoff, this.md));
          continue;
        }
        throw new ApiError(redact(`HTTP ${status} for ${method} ${path}`), status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${path}`);
        }
        if (timedOut && attempt === this.mr) {
          throw new Error(`Request timed out after ${this.to}ms: ${method} ${path}`);
        }
        if (attempt < this.mr) {
          await this.sl(this.bd * (attempt + 1));
          continue;
        }
        throw error instanceof Error && error.message.length > 0
          ? new Error(redact(error.message))
          : new Error(`Request failed: ${method} ${path}`);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
