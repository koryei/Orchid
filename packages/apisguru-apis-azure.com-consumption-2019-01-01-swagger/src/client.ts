/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/**
 * Compact route table: `[method, path template, operationId]` for 100% of the
 * operations in the Consumption OpenAPI document. Each path is stored exactly
 * once and shared by the manifest and the typed client methods.
 */
const EP = [
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", "Balances_GetForBillingPeriodByBillingAccount"],
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", "Balances_GetByBillingAccount"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrder"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrder"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrderAndReservation"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrderAndReservation"],
  ["GET", "/providers/Microsoft.Consumption/operations", "Operations_List"],
  ["GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetForBillingPeriodByManagementGroup"],
  ["GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetByManagementGroup"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", "PriceSheet_GetByBillingPeriod"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", "Forecasts_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", "PriceSheet_Get"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", "ReservationRecommendations_List"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/budgets", "Budgets_List"],
  ["DELETE", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_Delete"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_Get"],
  ["PUT", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_CreateOrUpdate"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/charges", "Charges_ListByScope"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/marketplaces", "Marketplaces_List"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/tags", "Tags_Get"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/usageDetails", "UsageDetails_List"],
] as const;

/** 100% of the operations defined in the Consumption OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = EP.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE = "https://management.azure.com";
const VER = "2019-01-01";
const TRAVERSAL = "Path traversal segment rejected";
const RETRYABLE = [429, 502, 503, 504];

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function clean(value: string): string {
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

function scopePath(value: string): string {
  const segments = value
    .split("/")
    .filter(Boolean)
    .map((part) => {
      if (part === "." || part === "..") {
        throw new Error(TRAVERSAL);
      }
      return encodeURIComponent(part);
    });
  if (segments.length === 0) {
    throw new Error("Missing path parameter: scope");
  }
  return `/${segments.join("/")}`;
}

function fill(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (!value) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      if (key === "scope") {
        return scopePath(value);
      }
      if (value === "." || value === "..") {
        throw new Error(TRAVERSAL);
      }
      return encodeURIComponent(value);
    })
    .replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Consumption management API.
 *
 * @example
 * const client = new ConsumptionClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly tk: string | undefined;
  private readonly hd: Readonly<Record<string, string>>;
  private readonly ms: number;
  private readonly mx: number;
  private readonly dl: number;
  private readonly fx: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VER;
    this.tk = options.token;
    this.hd = options.headers ?? {};
    this.ms = options.timeoutMs ?? 15_000;
    this.mx = options.maxRetries ?? 2;
    this.dl = options.baseDelayMs ?? 50;
    this.fx = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `GET .../billingAccounts/{billingAccountId}/.../billingPeriods/{billingPeriodName}/.../balances`. */
  async getBalanceForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    o: RequestOptions = {}
  ): Promise<Balance> {
    return this.send<Balance>("GET", fill(EP[0][1], { billingAccountId, billingPeriodName }), { signal: o.signal });
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`. */
  async getBalanceByBillingAccount(billingAccountId: string, o: RequestOptions = {}): Promise<Balance> {
    return this.send<Balance>("GET", fill(EP[1][1], { billingAccountId }), { signal: o.signal });
  }

  /** `GET .../reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`. */
  async listReservationDetailsByReservationOrder(
    reservationOrderId: string,
    filter: string,
    o: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    return this.send<ReservationDetailsListResult>("GET", fill(EP[2][1], { reservationOrderId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET .../reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`. */
  async listReservationSummariesByReservationOrder(
    reservationOrderId: string,
    grain: DataGrain,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    return this.send<ReservationSummariesListResult>("GET", fill(EP[3][1], { reservationOrderId }), {
      query: { grain, $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET .../reservationorders/{reservationOrderId}/reservations/{reservationId}/.../reservationDetails`. */
  async listReservationDetailsByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    filter: string,
    o: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    return this.send<ReservationDetailsListResult>("GET", fill(EP[4][1], { reservationOrderId, reservationId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET .../reservationorders/{reservationOrderId}/reservations/{reservationId}/.../reservationSummaries`. */
  async listReservationSummariesByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    grain: DataGrain,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    return this.send<ReservationSummariesListResult>("GET", fill(EP[5][1], { reservationOrderId, reservationId }), {
      query: { grain, $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /providers/Microsoft.Consumption/operations` - list every Consumption REST operation. */
  async listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", EP[6][1], { signal: o.signal });
  }

  /** `GET .../managementGroups/{managementGroupId}/.../billingPeriods/{billingPeriodName}/.../aggregatedcost`. */
  async getAggregatedCostForBillingPeriodByManagementGroup(
    managementGroupId: string,
    billingPeriodName: string,
    o: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.send<ManagementGroupAggregatedCostResult>(
      "GET",
      fill(EP[7][1], { managementGroupId, billingPeriodName }),
      { signal: o.signal }
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`. */
  async getAggregatedCostByManagementGroup(
    managementGroupId: string,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.send<ManagementGroupAggregatedCostResult>("GET", fill(EP[8][1], { managementGroupId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/.../billingPeriods/{billingPeriodName}/.../pricesheets/default`. */
  async getPriceSheetByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params: PriceSheetParams = {},
    o: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.send<PriceSheetResult>("GET", fill(EP[9][1], { subscriptionId, billingPeriodName }), {
      query: { $expand: params.expand, $skiptoken: params.skipToken, $top: params.top },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`. */
  async listForecasts(
    subscriptionId: string,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ForecastsListResult> {
    return this.send<ForecastsListResult>("GET", fill(EP[10][1], { subscriptionId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`. */
  async getPriceSheet(
    subscriptionId: string,
    params: PriceSheetParams = {},
    o: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.send<PriceSheetResult>("GET", fill(EP[11][1], { subscriptionId }), {
      query: { $expand: params.expand, $skiptoken: params.skipToken, $top: params.top },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations`. */
  async listReservationRecommendations(
    subscriptionId: string,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ReservationRecommendationsListResult> {
    return this.send<ReservationRecommendationsListResult>("GET", fill(EP[12][1], { subscriptionId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets`. */
  async listBudgets(scope: string, o: RequestOptions = {}): Promise<BudgetsListResult> {
    return this.send<BudgetsListResult>("GET", fill(EP[13][1], { scope }), { signal: o.signal });
  }

  /** `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async deleteBudget(scope: string, budgetName: string, o: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fill(EP[14][1], { scope, budgetName }), { signal: o.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async getBudget(scope: string, budgetName: string, o: RequestOptions = {}): Promise<Budget> {
    return this.send<Budget>("GET", fill(EP[15][1], { scope, budgetName }), { signal: o.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async createOrUpdateBudget(
    scope: string,
    budgetName: string,
    body: Budget,
    o: RequestOptions = {}
  ): Promise<Budget> {
    return this.send<Budget>("PUT", fill(EP[16][1], { scope, budgetName }), { body, signal: o.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/charges`. */
  async listCharges(scope: string, filter?: string, o: RequestOptions = {}): Promise<ChargeSummary> {
    return this.send<ChargeSummary>("GET", fill(EP[17][1], { scope }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/marketplaces`. */
  async listMarketplaces(
    scope: string,
    params: MarketplacesParams = {},
    o: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    return this.send<MarketplacesListResult>("GET", fill(EP[18][1], { scope }), {
      query: { $filter: params.filter, $top: params.top, $skiptoken: params.skipToken },
      signal: o.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/tags`. */
  async getTags(scope: string, o: RequestOptions = {}): Promise<TagsResult> {
    return this.send<TagsResult>("GET", fill(EP[19][1], { scope }), { signal: o.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetails(
    scope: string,
    params: UsageDetailsParams = {},
    o: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    return this.send<UsageDetailsListResult>("GET", fill(EP[20][1], { scope }), {
      query: {
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skipToken,
        $top: params.top,
        $apply: params.apply,
      },
      signal: o.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<{ data: unknown }> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.ms);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hd)) {
          headers.set(key, clean(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.tk !== undefined) {
          headers.set("Authorization", `Bearer ${clean(this.tk)}`);
        }
        const response = await this.fx(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return { data: parsed };
        }
        if (RETRYABLE.includes(response.status) && attempt < this.mx) {
          const wait = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(Number.isFinite(wait) && wait > 0 ? Math.min(wait * 1000, 2_000) : this.dl * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.mx) {
          throw error;
        }
        await sleep(this.dl * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
