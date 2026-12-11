/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2019-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-05-01";

/** Every distinct path template of the OpenAPI document. */
const P = {
  balancesByBillingPeriod:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
  balancesByBillingAccount:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
  reservationDetailsByBillingAccount:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationDetails",
  reservationSummariesByBillingAccount:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationSummaries",
  reservationRecommendationsByBillingAccount:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/microsoft.consumption/ReservationRecommendations",
  reservationDetailsByReservationOrder:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
  reservationSummariesByReservationOrder:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
  reservationDetailsByReservation:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
  reservationSummariesByReservation:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
  operations: "/providers/Microsoft.Consumption/operations",
  aggregatedCostByBillingPeriod:
    "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
  aggregatedCost:
    "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
  priceSheetByBillingPeriod:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
  forecasts: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
  priceSheet: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
  reservationRecommendations:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
  budgets: "/{scope}/providers/Microsoft.Consumption/budgets",
  budget: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
  charges: "/{scope}/providers/Microsoft.Consumption/charges",
  marketplaces: "/{scope}/providers/Microsoft.Consumption/marketplaces",
  tags: "/{scope}/providers/Microsoft.Consumption/tags",
  usageDetails: "/{scope}/providers/Microsoft.Consumption/usageDetails",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: P.balancesByBillingPeriod,
    operationId: "Balances_GetForBillingPeriodByBillingAccount",
  },
  { method: "GET", path: P.balancesByBillingAccount, operationId: "Balances_GetByBillingAccount" },
  {
    method: "GET",
    path: P.reservationDetailsByBillingAccount,
    operationId: "ReservationsDetails_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: P.reservationSummariesByBillingAccount,
    operationId: "ReservationsSummaries_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: P.reservationRecommendationsByBillingAccount,
    operationId: "ReservationRecommendations_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: P.reservationDetailsByReservationOrder,
    operationId: "ReservationsDetails_ListByReservationOrder",
  },
  {
    method: "GET",
    path: P.reservationSummariesByReservationOrder,
    operationId: "ReservationsSummaries_ListByReservationOrder",
  },
  {
    method: "GET",
    path: P.reservationDetailsByReservation,
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: P.reservationSummariesByReservation,
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
  },
  { method: "GET", path: P.operations, operationId: "Operations_List" },
  {
    method: "GET",
    path: P.aggregatedCostByBillingPeriod,
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
  },
  { method: "GET", path: P.aggregatedCost, operationId: "AggregatedCost_GetByManagementGroup" },
  { method: "GET", path: P.priceSheetByBillingPeriod, operationId: "PriceSheet_GetByBillingPeriod" },
  { method: "GET", path: P.forecasts, operationId: "Forecasts_List" },
  { method: "GET", path: P.priceSheet, operationId: "PriceSheet_Get" },
  {
    method: "GET",
    path: P.reservationRecommendations,
    operationId: "ReservationRecommendations_List",
  },
  { method: "GET", path: P.budgets, operationId: "Budgets_List" },
  { method: "DELETE", path: P.budget, operationId: "Budgets_Delete" },
  { method: "GET", path: P.budget, operationId: "Budgets_Get" },
  { method: "PUT", path: P.budget, operationId: "Budgets_CreateOrUpdate" },
  { method: "GET", path: P.charges, operationId: "Charges_ListByScope" },
  { method: "GET", path: P.marketplaces, operationId: "Marketplaces_List" },
  { method: "GET", path: P.tags, operationId: "Tags_Get" },
  { method: "GET", path: P.usageDetails, operationId: "UsageDetails_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Granularity of reservation summary data. */
export type Grain = "daily" | "monthly";

/** Cost/usage metric selector for usage details. */
export type MetricType = "actualcost" | "amortizedcost" | "usage";

/** Shared ARM envelope fields. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Paged ARM collection envelope. */
export interface ListResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Named amount pair used by balance adjustments and purchases. */
export interface NameValuePair {
  readonly name?: string;
  readonly value?: number;
}

/** Properties of the balance resource. */
export interface BalanceProperties {
  readonly adjustmentDetails?: readonly NameValuePair[];
  readonly adjustments?: number;
  readonly azureMarketplaceServiceCharges?: number;
  readonly beginningBalance?: number;
  readonly billingFrequency?: "Month" | "Quarter" | "Year";
  readonly chargesBilledSeparately?: number;
  readonly currency?: string;
  readonly endingBalance?: number;
  readonly newPurchases?: number;
  readonly newPurchasesDetails?: readonly NameValuePair[];
  readonly priceHidden?: boolean;
  readonly serviceOverage?: number;
  readonly totalOverage?: number;
  readonly totalUsage?: number;
  readonly utilized?: number;
}

/** A balance resource. */
export interface Balance extends ArmResource {
  readonly properties?: BalanceProperties;
}

/** Properties of a reservation detail record. */
export interface ReservationDetailProperties {
  readonly instanceFlexibilityGroup?: string;
  readonly instanceFlexibilityRatio?: string;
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
export interface ReservationDetail extends ArmResource {
  readonly properties?: ReservationDetailProperties;
}

/** Properties of a reservation summary record. */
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
export interface ReservationSummary extends ArmResource {
  readonly properties?: ReservationSummaryProperties;
}

/** Properties of a reservation recommendation. */
export interface ReservationRecommendationProperties {
  readonly costWithNoReservedInstances?: number;
  readonly firstUsageDate?: string;
  readonly instanceFlexibilityGroup?: string;
  readonly instanceFlexibilityRatio?: number;
  readonly lookBackPeriod?: string;
  readonly meterId?: string;
  readonly netSavings?: number;
  readonly normalizedSize?: string;
  readonly recommendedQuantity?: number;
  readonly recommendedQuantityNormalized?: number;
  readonly scope?: string;
  readonly term?: string;
  readonly totalCostWithReservedInstances?: number;
}

/** A reservation recommendation resource. */
export interface ReservationRecommendation extends ArmResource {
  readonly location?: string;
  readonly sku?: string;
  readonly properties?: ReservationRecommendationProperties;
}

/** Display metadata of one Consumption RP operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Aggregated cost properties of a management group. */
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
export interface ManagementGroupAggregatedCostResult extends ArmResource {
  readonly properties?: ManagementGroupAggregatedCostProperties;
}

/** Meter details of a price sheet row. */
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

/** One price sheet row. */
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

/** Price sheet payload. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult extends ArmResource {
  readonly properties?: PriceSheetModel;
}

/** One forecast confidence level. */
export interface ForecastConfidenceLevel {
  readonly bound?: "Upper" | "Lower";
  readonly percentage?: number;
  readonly value?: number;
}

/** Properties of a forecast charge. */
export interface ForecastProperties {
  readonly charge?: number;
  readonly chargeType?: "Actual" | "Forecast";
  readonly confidenceLevels?: readonly ForecastConfidenceLevel[];
  readonly currency?: string;
  readonly grain?: "Daily" | "Monthly" | "Yearly";
  readonly usageDate?: string;
}

/** A forecast resource. */
export interface Forecast extends ArmResource {
  readonly properties?: ForecastProperties;
}

/** Start and end date of a budget. */
export interface BudgetTimePeriod {
  readonly endDate?: string;
  readonly startDate: string;
}

/** Currently tracked spend of a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Filters applied to a budget. */
export interface BudgetFilters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
  readonly tags?: Readonly<Record<string, readonly string[]>>;
}

/** Comparison operator of a budget notification. */
export type BudgetOperator = "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";

/** A budget notification rule. */
export interface BudgetNotification {
  readonly contactEmails: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled: boolean;
  readonly operator: BudgetOperator;
  readonly threshold: number;
}

/** Time grain covered by a budget. */
export type BudgetTimeGrain =
  | "Monthly"
  | "Quarterly"
  | "Annually"
  | "BillingMonth"
  | "BillingQuarter"
  | "BillingAnnual";

/** Properties of a budget. */
export interface BudgetProperties {
  readonly amount: number;
  readonly category: "Cost" | "Usage";
  readonly currentSpend?: CurrentSpend;
  readonly filters?: BudgetFilters;
  readonly notifications?: Readonly<Record<string, BudgetNotification>>;
  readonly timeGrain: BudgetTimeGrain;
  readonly timePeriod: BudgetTimePeriod;
}

/** A budget resource. */
export interface Budget extends ArmResource {
  readonly eTag?: string;
  readonly properties?: BudgetProperties;
}

/** Properties of a charge summary. */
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
export interface ChargeSummary extends ArmResource {
  readonly properties?: ChargeSummaryProperties;
}

/** Properties of a marketplace record. */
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

/** A marketplace resource. */
export interface Marketplace extends ArmResource {
  readonly properties?: MarketplaceProperties;
}

/** A tag key. */
export interface Tag {
  readonly key?: string;
}

/** Properties of the tags resource. */
export interface TagProperties {
  readonly tags?: readonly Tag[];
}

/** A resource listing all available tag keys. */
export interface TagsResult extends ArmResource {
  readonly properties?: TagProperties;
}

/** Meter details attached to a usage detail. */
export interface MeterDetailsResponse {
  readonly meterCategory?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly serviceFamily?: string;
  readonly unitOfMeasure?: string;
}

/** Properties of a usage detail record. */
export interface UsageDetailProperties {
  readonly accountName?: string;
  readonly accountOwnerId?: string;
  readonly additionalInfo?: string;
  readonly billingAccountId?: string;
  readonly billingAccountName?: string;
  readonly billingCurrency?: string;
  readonly billingPeriodEndDate?: string;
  readonly billingPeriodStartDate?: string;
  readonly billingProfileId?: string;
  readonly billingProfileName?: string;
  readonly chargeType?: string;
  readonly consumedService?: string;
  readonly cost?: number;
  readonly costCenter?: string;
  readonly date?: string;
  readonly effectivePrice?: number;
  readonly frequency?: string;
  readonly invoiceSection?: string;
  readonly isAzureCreditEligible?: boolean;
  readonly meterDetails?: MeterDetailsResponse;
  readonly meterId?: string;
  readonly offerId?: string;
  readonly partNumber?: string;
  readonly planName?: string;
  readonly product?: string;
  readonly productOrderId?: string;
  readonly productOrderName?: string;
  readonly publisherName?: string;
  readonly publisherType?: string;
  readonly quantity?: number;
  readonly reservationId?: string;
  readonly reservationName?: string;
  readonly resourceGroup?: string;
  readonly resourceId?: string;
  readonly resourceLocation?: string;
  readonly resourceName?: string;
  readonly serviceInfo1?: string;
  readonly serviceInfo2?: string;
  readonly subscriptionId?: string;
  readonly subscriptionName?: string;
  readonly term?: string;
  readonly unitPrice?: number;
}

/** A usage detail resource. */
export interface UsageDetail extends ArmResource {
  readonly properties?: UsageDetailProperties;
}

/** Error details returned by the Consumption RP. */
export interface ConsumptionErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error envelope returned by the Consumption RP. */
export interface ConsumptionErrorResponse {
  readonly error?: ConsumptionErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query options shared by every operation. */
export interface ApiVersionOptions {
  apiVersion?: string;
}

/** Options of `Balances_GetForBillingPeriodByBillingAccount`. */
export interface BalanceForBillingPeriodParams extends ApiVersionOptions {
  billingAccountId: string;
  billingPeriodName: string;
}

/** Options of `Balances_GetByBillingAccount`. */
export interface BalanceParams extends ApiVersionOptions {
  billingAccountId: string;
}

/** Options of `ReservationsDetails_ListByBillingAccountId`. */
export interface ReservationDetailsByBillingAccountParams extends ApiVersionOptions {
  billingAccountId: string;
  filter: string;
}

/** Options of `ReservationsSummaries_ListByBillingAccountId`. */
export interface ReservationSummariesByBillingAccountParams extends ApiVersionOptions {
  billingAccountId: string;
  grain: Grain;
  filter?: string;
}

/** Options of `ReservationRecommendations_ListByBillingAccountId`. */
export interface ReservationRecommendationsByBillingAccountParams extends ApiVersionOptions {
  billingAccountId: string;
  filter?: string;
}

/** Options of `ReservationsDetails_ListByReservationOrder`. */
export interface ReservationDetailsByReservationOrderParams extends ApiVersionOptions {
  reservationOrderId: string;
  filter: string;
}

/** Options of `ReservationsSummaries_ListByReservationOrder`. */
export interface ReservationSummariesByReservationOrderParams extends ApiVersionOptions {
  reservationOrderId: string;
  grain: Grain;
  filter?: string;
}

/** Options of `ReservationsDetails_ListByReservationOrderAndReservation`. */
export interface ReservationDetailsByReservationParams extends ApiVersionOptions {
  reservationOrderId: string;
  reservationId: string;
  filter: string;
}

/** Options of `ReservationsSummaries_ListByReservationOrderAndReservation`. */
export interface ReservationSummariesByReservationParams extends ApiVersionOptions {
  reservationOrderId: string;
  reservationId: string;
  grain: Grain;
  filter?: string;
}

/** Options of `Operations_List`. */
export interface OperationsListParams extends ApiVersionOptions {}

/** Options of `AggregatedCost_GetForBillingPeriodByManagementGroup`. */
export interface AggregatedCostForBillingPeriodParams extends ApiVersionOptions {
  managementGroupId: string;
  billingPeriodName: string;
}

/** Options of `AggregatedCost_GetByManagementGroup`. */
export interface AggregatedCostParams extends ApiVersionOptions {
  managementGroupId: string;
  filter?: string;
}

/** Options of `PriceSheet_GetByBillingPeriod`. */
export interface PriceSheetByBillingPeriodParams extends ApiVersionOptions {
  subscriptionId: string;
  billingPeriodName: string;
  expand?: string;
  skiptoken?: string;
  top?: number;
}

/** Options of `Forecasts_List`. */
export interface ForecastsListParams extends ApiVersionOptions {
  subscriptionId: string;
  filter?: string;
}

/** Options of `PriceSheet_Get`. */
export interface PriceSheetParams extends ApiVersionOptions {
  subscriptionId: string;
  expand?: string;
  skiptoken?: string;
  top?: number;
}

/** Options of `ReservationRecommendations_List`. */
export interface ReservationRecommendationsParams extends ApiVersionOptions {
  subscriptionId: string;
  filter?: string;
}

/** Options of `Budgets_List`. */
export interface BudgetsListParams extends ApiVersionOptions {
  scope: string;
}

/** Options of `Budgets_Get` and `Budgets_Delete`. */
export interface BudgetParams extends ApiVersionOptions {
  scope: string;
  budgetName: string;
}

/** Options of `Budgets_CreateOrUpdate`. */
export interface BudgetCreateOrUpdateParams extends BudgetParams {
  body: Budget;
}

/** Options of `Charges_ListByScope`. */
export interface ChargesListParams extends ApiVersionOptions {
  scope: string;
  filter?: string;
}

/** Options of `Marketplaces_List`. */
export interface MarketplacesListParams extends ApiVersionOptions {
  scope: string;
  filter?: string;
  top?: number;
  skiptoken?: string;
}

/** Options of `Tags_Get`. */
export interface TagsGetParams extends ApiVersionOptions {
  scope: string;
}

/** Options of `UsageDetails_List`. */
export interface UsageDetailsListParams extends ApiVersionOptions {
  scope: string;
  expand?: string;
  filter?: string;
  skiptoken?: string;
  top?: number;
  metric?: MetricType;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function encodeScope(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const parts = trimmed.split("/");
  for (const part of parts) {
    if (part.length === 0 || part === "." || part === "..") {
      throw new Error(`Invalid path segment in ${label}`);
    }
  }
  return parts.map((part) => encodeURIComponent(part)).join("/");
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const raw = values[key];
    if (raw === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return key === "scope" ? encodeScope(raw, key) : encodeSegment(raw, key);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const balances = await client.balancesGetByBillingAccount({ billingAccountId: "123456" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`. */
  async balancesGetForBillingPeriodByBillingAccount(
    params: BalanceForBillingPeriodParams,
    options: RequestOptions = {}
  ): Promise<Balance> {
    return this.request<Balance>(
      "GET",
      expandPath(P.balancesByBillingPeriod, {
        billingAccountId: params.billingAccountId,
        billingPeriodName: params.billingPeriodName,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`. */
  async balancesGetByBillingAccount(
    params: BalanceParams,
    options: RequestOptions = {}
  ): Promise<Balance> {
    return this.request<Balance>(
      "GET",
      expandPath(P.balancesByBillingAccount, { billingAccountId: params.billingAccountId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationDetails`. */
  async reservationsDetailsListByBillingAccountId(
    params: ReservationDetailsByBillingAccountParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationDetail>> {
    return this.request<ListResult<ReservationDetail>>(
      "GET",
      expandPath(P.reservationDetailsByBillingAccount, {
        billingAccountId: params.billingAccountId,
      }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationSummaries`. */
  async reservationsSummariesListByBillingAccountId(
    params: ReservationSummariesByBillingAccountParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationSummary>> {
    return this.request<ListResult<ReservationSummary>>(
      "GET",
      expandPath(P.reservationSummariesByBillingAccount, {
        billingAccountId: params.billingAccountId,
      }),
      {
        grain: params.grain,
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET .../billingAccounts/{billingAccountId}/providers/microsoft.consumption/ReservationRecommendations`. */
  async reservationRecommendationsListByBillingAccountId(
    params: ReservationRecommendationsByBillingAccountParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationRecommendation>> {
    return this.request<ListResult<ReservationRecommendation>>(
      "GET",
      expandPath(P.reservationRecommendationsByBillingAccount, {
        billingAccountId: params.billingAccountId,
      }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`. */
  async reservationsDetailsListByReservationOrder(
    params: ReservationDetailsByReservationOrderParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationDetail>> {
    return this.request<ListResult<ReservationDetail>>(
      "GET",
      expandPath(P.reservationDetailsByReservationOrder, {
        reservationOrderId: params.reservationOrderId,
      }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`. */
  async reservationsSummariesListByReservationOrder(
    params: ReservationSummariesByReservationOrderParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationSummary>> {
    return this.request<ListResult<ReservationSummary>>(
      "GET",
      expandPath(P.reservationSummariesByReservationOrder, {
        reservationOrderId: params.reservationOrderId,
      }),
      {
        grain: params.grain,
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET .../reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails`. */
  async reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationDetailsByReservationParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationDetail>> {
    return this.request<ListResult<ReservationDetail>>(
      "GET",
      expandPath(P.reservationDetailsByReservation, {
        reservationOrderId: params.reservationOrderId,
        reservationId: params.reservationId,
      }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries`. */
  async reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationSummariesByReservationParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationSummary>> {
    return this.request<ListResult<ReservationSummary>>(
      "GET",
      expandPath(P.reservationSummariesByReservation, {
        reservationOrderId: params.reservationOrderId,
        reservationId: params.reservationId,
      }),
      {
        grain: params.grain,
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Consumption/operations`. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Operation>> {
    return this.request<ListResult<Operation>>(
      "GET",
      P.operations,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`. */
  async aggregatedCostGetForBillingPeriodByManagementGroup(
    params: AggregatedCostForBillingPeriodParams,
    options: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.request<ManagementGroupAggregatedCostResult>(
      "GET",
      expandPath(P.aggregatedCostByBillingPeriod, {
        managementGroupId: params.managementGroupId,
        billingPeriodName: params.billingPeriodName,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`. */
  async aggregatedCostGetByManagementGroup(
    params: AggregatedCostParams,
    options: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.request<ManagementGroupAggregatedCostResult>(
      "GET",
      expandPath(P.aggregatedCost, { managementGroupId: params.managementGroupId }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`. */
  async priceSheetGetByBillingPeriod(
    params: PriceSheetByBillingPeriodParams,
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.request<PriceSheetResult>(
      "GET",
      expandPath(P.priceSheetByBillingPeriod, {
        subscriptionId: params.subscriptionId,
        billingPeriodName: params.billingPeriodName,
      }),
      {
        $expand: params.expand,
        $skiptoken: params.skiptoken,
        $top: params.top,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`. */
  async forecastsList(
    params: ForecastsListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Forecast>> {
    return this.request<ListResult<Forecast>>(
      "GET",
      expandPath(P.forecasts, { subscriptionId: params.subscriptionId }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`. */
  async priceSheetGet(
    params: PriceSheetParams,
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.request<PriceSheetResult>(
      "GET",
      expandPath(P.priceSheet, { subscriptionId: params.subscriptionId }),
      {
        $expand: params.expand,
        $skiptoken: params.skiptoken,
        $top: params.top,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations`. */
  async reservationRecommendationsList(
    params: ReservationRecommendationsParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ReservationRecommendation>> {
    return this.request<ListResult<ReservationRecommendation>>(
      "GET",
      expandPath(P.reservationRecommendations, { subscriptionId: params.subscriptionId }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets`. */
  async budgetsList(
    params: BudgetsListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Budget>> {
    return this.request<ListResult<Budget>>(
      "GET",
      expandPath(P.budgets, { scope: params.scope }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async budgetsDelete(params: BudgetParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      expandPath(P.budget, { scope: params.scope, budgetName: params.budgetName }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async budgetsGet(params: BudgetParams, options: RequestOptions = {}): Promise<Budget> {
    return this.request<Budget>(
      "GET",
      expandPath(P.budget, { scope: params.scope, budgetName: params.budgetName }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async budgetsCreateOrUpdate(
    params: BudgetCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "PUT",
      expandPath(P.budget, { scope: params.scope, budgetName: params.budgetName }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/charges`. */
  async chargesListByScope(
    params: ChargesListParams,
    options: RequestOptions = {}
  ): Promise<ChargeSummary> {
    return this.request<ChargeSummary>(
      "GET",
      expandPath(P.charges, { scope: params.scope }),
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/marketplaces`. */
  async marketplacesList(
    params: MarketplacesListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Marketplace>> {
    return this.request<ListResult<Marketplace>>(
      "GET",
      expandPath(P.marketplaces, { scope: params.scope }),
      {
        $filter: params.filter,
        $top: params.top,
        $skiptoken: params.skiptoken,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/tags`. */
  async tagsGet(params: TagsGetParams, options: RequestOptions = {}): Promise<TagsResult> {
    return this.request<TagsResult>(
      "GET",
      expandPath(P.tags, { scope: params.scope }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/usageDetails`. */
  async usageDetailsList(
    params: UsageDetailsListParams,
    options: RequestOptions = {}
  ): Promise<ListResult<UsageDetail>> {
    return this.request<ListResult<UsageDetail>>(
      "GET",
      expandPath(P.usageDetails, { scope: params.scope }),
      {
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skiptoken,
        $top: params.top,
        metric: params.metric,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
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
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** A durable OAuth credential set returned by a refresh endpoint. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly refreshToken?: string;
  /** Lifetime of the access token in seconds (defaults to 3600). */
  readonly expiresInSec?: number;
}

/** Exchanges a refresh token for a fresh access token. */
export type TokenRefresher = (refreshToken: string) => Promise<OAuthToken>;

/** Constructor options for {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  /** Initial access token, possibly already expired. */
  accessToken: string;
  /** Refresh token used when the access token expires. */
  refreshToken?: string;
  /** Lifetime of the initial access token in seconds (defaults to 3600). */
  expiresInSec?: number;
  /** Refresh implementation; required to renew an expired token. */
  refresh?: TokenRefresher;
  /** Clock injection for deterministic expiry tests. */
  now?: () => number;
  /** Refresh this many seconds before the real expiry (defaults to 60). */
  skewSec?: number;
}

/**
 * Single-flight OAuth token provider.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests never
 * spends more than one refresh token (refresh-token rotation race protection).
 */
export class OAuthTokenProvider {
  private accessToken: string;
  private refreshToken: string | undefined;
  private expiresAt: number;
  private readonly expiresInSec: number;
  private readonly refreshFn: TokenRefresher | undefined;
  private readonly now: () => number;
  private readonly skewSec: number;
  private inflight: Promise<string> | null = null;
  /** Number of refresh calls actually started (observable for tests/bench). */
  refreshes = 0;

  constructor(options: OAuthTokenProviderOptions) {
    this.accessToken = options.accessToken;
    this.refreshToken = options.refreshToken;
    this.expiresInSec = options.expiresInSec ?? 3600;
    this.refreshFn = options.refresh;
    this.now = options.now ?? (() => Date.now());
    this.skewSec = options.skewSec ?? 60;
    this.expiresAt = this.now() + this.expiresInSec * 1000;
  }

  /** True when the cached token is missing, expired or inside the skew window. */
  isExpired(): boolean {
    return this.now() >= this.expiresAt - this.skewSec * 1000;
  }

  /** Current cached token without triggering a refresh. */
  get current(): string {
    return this.accessToken;
  }

  /** Returns a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    if (!this.isExpired()) {
      return this.accessToken;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const refreshFn = this.refreshFn;
    const refreshToken = this.refreshToken;
    if (refreshFn === undefined) {
      throw new Error("OAuth access token expired and no refresh implementation is configured");
    }
    if (refreshToken === undefined) {
      throw new Error("OAuth access token expired and no refresh token is available");
    }
    this.refreshes += 1;
    const pending = refreshFn(refreshToken)
      .then((token) => {
        this.accessToken = token.accessToken;
        if (token.refreshToken !== undefined) {
          this.refreshToken = token.refreshToken;
        }
        const lifetime = token.expiresInSec ?? this.expiresInSec;
        this.expiresAt = this.now() + lifetime * 1000;
        return token.accessToken;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }

  /** Forces the next {@link getToken} call to refresh. */
  expire(): void {
    this.expiresAt = this.now() - 1;
  }
}

/**
 * Builds a client whose bearer token comes from a single-flight
 * {@link OAuthTokenProvider}, so concurrent callers never race a refresh.
 */
export async function clientWithToken(
  provider: OAuthTokenProvider,
  options: ClientOptions = {}
): Promise<OrchidClient> {
  const accessToken = await provider.getToken();
  return new OrchidClient({ ...options, accessToken });
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Races a promise against an abort signal.
 *
 * Rejects with the standard `AbortError` when the signal is already aborted or
 * aborts while the promise is pending, which keeps token refreshes and retries
 * cancellable from the outside.
 */
export async function withAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (signal === undefined) {
    return promise;
  }
  if (signal.aborted) {
    throw abortError();
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => {
        signal.removeEventListener("abort", onAbort);
      });
  });
}
