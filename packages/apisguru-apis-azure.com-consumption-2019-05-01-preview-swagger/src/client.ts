/**
 * Zero-dependency TypeScript SDK for the Azure Consumption management API
 * (`ConsumptionManagementClient`, api-version `2019-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Any JSON value returned by the service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object returned by the service. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

const CONSUMPTION = "/providers/Microsoft.Consumption";
const SUBS = "/subscriptions/{subscriptionId}";
const ACCOUNTS = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const GROUPS = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const ORDERS = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATIONS = `${ORDERS}/reservations/{reservationId}`;
const SCOPE = "/{scope}";
const PERIODS = "/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}";

/** Every OpenAPI operation as a `[method, path template, operationId]` row. */
const TABLE: readonly (readonly [string, string, string])[] = [
  ["GET", `${ACCOUNTS}${PERIODS}${CONSUMPTION}/balances`, "Balances_GetForBillingPeriodByBillingAccount"],
  ["GET", `${ACCOUNTS}${CONSUMPTION}/balances`, "Balances_GetByBillingAccount"],
  ["GET", `${ORDERS}${CONSUMPTION}/reservationDetails`, "ReservationsDetails_ListByReservationOrder"],
  ["GET", `${ORDERS}${CONSUMPTION}/reservationSummaries`, "ReservationsSummaries_ListByReservationOrder"],
  [
    "GET",
    `${RESERVATIONS}${CONSUMPTION}/reservationDetails`,
    "ReservationsDetails_ListByReservationOrderAndReservation",
  ],
  [
    "GET",
    `${RESERVATIONS}${CONSUMPTION}/reservationSummaries`,
    "ReservationsSummaries_ListByReservationOrderAndReservation",
  ],
  ["GET", `${CONSUMPTION}/operations`, "Operations_List"],
  [
    "GET",
    `${GROUPS}${PERIODS}/Microsoft.Consumption/aggregatedcost`,
    "AggregatedCost_GetForBillingPeriodByManagementGroup",
  ],
  ["GET", `${GROUPS}${CONSUMPTION}/aggregatedcost`, "AggregatedCost_GetByManagementGroup"],
  ["GET", `${SUBS}${PERIODS}${CONSUMPTION}/pricesheets/default`, "PriceSheet_GetByBillingPeriod"],
  ["GET", `${SUBS}${CONSUMPTION}/forecasts`, "Forecasts_List"],
  ["GET", `${SUBS}${CONSUMPTION}/pricesheets/default`, "PriceSheet_Get"],
  ["GET", `${SUBS}${CONSUMPTION}/reservationRecommendations`, "ReservationRecommendations_List"],
  ["GET", `${SCOPE}${CONSUMPTION}/budgets`, "Budgets_List"],
  ["DELETE", `${SCOPE}${CONSUMPTION}/budgets/{budgetName}`, "Budgets_Delete"],
  ["GET", `${SCOPE}${CONSUMPTION}/budgets/{budgetName}`, "Budgets_Get"],
  ["PUT", `${SCOPE}${CONSUMPTION}/budgets/{budgetName}`, "Budgets_CreateOrUpdate"],
  ["GET", `${SCOPE}${CONSUMPTION}/charges`, "Charges_ListByScope"],
  ["GET", `${SCOPE}${CONSUMPTION}/marketplaces`, "Marketplaces_List"],
  ["GET", `${SCOPE}${CONSUMPTION}/tags`, "Tags_Get"],
  ["GET", `${SCOPE}${CONSUMPTION}/usageDetails`, "UsageDetails_List"],
  ["POST", `${SCOPE}${CONSUMPTION}/usageDetails/download`, "UsageDetails_Download"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** ARM proxy resource envelope (adds an eTag). */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly eTag?: string;
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** The error response from the service. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** The properties of a balance. */
export interface BalanceProperties {
  readonly adjustments?: number;
  readonly azureMarketplaceServiceCharges?: number;
  readonly beginningBalance?: number;
  readonly billingFrequency?: "Month" | "Quarter" | "Year";
  readonly chargesBilledSeparately?: number;
  readonly currency?: string;
  readonly endingBalance?: number;
  readonly newPurchases?: number;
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

/** Notification attached to a budget. */
export interface Notification {
  readonly contactEmails: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled: boolean;
  readonly operator: "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";
  readonly threshold: number;
}

/** Filters applied to a budget. */
export interface Filters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
  readonly tags?: Record<string, readonly string[]>;
}

/** The properties of a budget. */
export interface BudgetProperties {
  readonly amount?: number;
  readonly category?: "Cost" | "Usage";
  readonly currentSpend?: { readonly amount?: number; readonly unit?: string };
  readonly filters?: Filters;
  readonly notifications?: Record<string, Notification>;
  readonly timeGrain?: "Monthly" | "Quarterly" | "Annually";
  readonly timePeriod?: { readonly startDate?: string; readonly endDate?: string };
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

/** A forecast resource. */
export interface Forecast extends Resource {
  readonly properties?: {
    readonly charge?: number;
    readonly chargeType?: "Actual" | "Forecast";
    readonly currency?: string;
    readonly grain?: "Daily" | "Monthly" | "Yearly";
    readonly usageDate?: string;
  };
}

/** Result of listing forecasts. */
export interface ForecastsListResult {
  readonly value?: readonly Forecast[];
}

/** Management group aggregated cost resource. */
export interface ManagementGroupAggregatedCostResult extends Resource {
  readonly properties?: {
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
  };
}

/** A marketplace usage detail resource. */
export interface Marketplace extends Resource {
  readonly properties?: JsonObject;
}

/** Result of listing marketplaces. */
export interface MarketplacesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Marketplace[];
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: { readonly operation?: string; readonly provider?: string; readonly resource?: string };
}

/** Result of listing operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties of the price sheet. */
export interface PriceSheetProperties {
  readonly billingPeriodId?: string;
  readonly currencyCode?: string;
  readonly includedQuantity?: number;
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

/** A reservation detail resource. */
export interface ReservationDetail extends Resource {
  readonly properties?: {
    readonly instanceId?: string;
    readonly reservationId?: string;
    readonly reservationOrderId?: string;
    readonly reservedHours?: number;
    readonly skuName?: string;
    readonly totalReservedQuantity?: number;
    readonly usageDate?: string;
    readonly usedHours?: number;
  };
}

/** Result of listing reservation details. */
export interface ReservationDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationDetail[];
}

/** A reservation summary resource. */
export interface ReservationSummary extends Resource {
  readonly properties?: {
    readonly avgUtilizationPercentage?: number;
    readonly maxUtilizationPercentage?: number;
    readonly minUtilizationPercentage?: number;
    readonly reservationId?: string;
    readonly reservationOrderId?: string;
    readonly reservedHours?: number;
    readonly skuName?: string;
    readonly usageDate?: string;
    readonly usedHours?: number;
  };
}

/** Result of listing reservation summaries. */
export interface ReservationSummariesListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationSummary[];
}

/** A reservation recommendation resource. */
export interface ReservationRecommendation extends Resource {
  readonly location?: string;
  readonly sku?: string;
  readonly properties?: {
    readonly costWithNoReservedInstances?: number;
    readonly firstUsageDate?: string;
    readonly lookBackPeriod?: string;
    readonly meterId?: string;
    readonly netSavings?: number;
    readonly recommendedQuantity?: number;
    readonly scope?: string;
    readonly term?: string;
    readonly totalCostWithReservedInstances?: number;
  };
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

/** A resource listing all tags. */
export interface TagsResult extends ProxyResource {
  readonly properties?: { readonly tags?: readonly Tag[] };
}

/** A usage detail resource. */
export interface UsageDetail extends Resource {
  readonly properties?: JsonObject;
}

/** Result of listing usage details. */
export interface UsageDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageDetail[];
}

/** Download response of usage details. */
export interface UsageDetailsDownloadResponse extends Resource {
  readonly properties?: { readonly downloadUrl?: string; readonly validTill?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters addressing an Azure subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters addressing a billing account. */
export interface BillingAccountParams {
  readonly billingAccountId: string;
}

/** Parameters addressing a billing account and billing period. */
export interface BillingAccountPeriodParams extends BillingAccountParams {
  readonly billingPeriodName: string;
}

/** Parameters addressing a management group. */
export interface ManagementGroupParams {
  readonly managementGroupId: string;
}

/** Parameters addressing a reservation order. */
export interface ReservationOrderParams {
  readonly reservationOrderId: string;
}

/** Parameters addressing a reservation inside an order. */
export interface ReservationParams extends ReservationOrderParams {
  readonly reservationId: string;
}

/** Parameters addressing an arbitrary ARM scope. */
export interface ScopeParams {
  readonly scope: string;
}

/** Parameters addressing a budget inside a scope. */
export interface BudgetParams extends ScopeParams {
  readonly budgetName: string;
}

/** Paging / filtering query parameters shared by list operations. */
export interface ListQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skiptoken?: string;
  readonly expand?: string;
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

const BASE = "https://management.azure.com";
const VERSION = "2019-05-01-preview";
const RETRYABLE = "429,502,503,504";
const RAW_PARAMS = "scope";
/** SDK parameter name -> OData query parameter name. */
const ODATA: Readonly<Record<string, string>> = { filter: "$filter", expand: "$expand", top: "$top", skiptoken: "$skiptoken" };

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(key: string, value: PathValue): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error(`Missing required path parameter: ${key}`);
  }
  if (text.includes("..") || /[\r\n\0]/.test(text)) {
    throw new Error(`Unsafe path parameter: ${text}`);
  }
  if (key === RAW_PARAMS) {
    const trimmed = text.replace(/^\/+/, "").replace(/\/+$/, "");
    if (!/^[A-Za-z0-9._~/-]+$/.test(trimmed)) {
      throw new Error(`Unsafe path parameter: ${text}`);
    }
    return trimmed;
  }
  if (text.includes("/") || text.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${text}`);
  }
  return encodeURIComponent(text);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseSuccessBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", status, text);
  }
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** `Operations_List` -> `operationsList` (the SDK method name of an operation). */
export function methodName(operationId: string): string {
  const [group = "", ...rest] = operationId.split("_");
  const action = rest.join("");
  return group.charAt(0).toLowerCase() + group.slice(1) + action.charAt(0).toUpperCase() + action.slice(1);
}

/**
 * Typed client for the Azure Consumption management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const balances = await client.balancesGetByBillingAccount({ billingAccountId: "123456" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /**
   * Issue one HTTP request with timeout, single-flight auth, retries and
   * OData query parameters. Shared by every table-driven operation.
   */
  async request(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<unknown> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      if (options.signal?.aborted) {
        controller.abort();
      }
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          try {
            return parseSuccessBody(text, response.status);
          } catch (parseError) {
            lastError = parseError;
            if (attempt < this.maxRetries) {
              await sleep(this.baseDelayMs * (attempt + 1));
              continue;
            }
            throw parseError;
          }
        }

        const parsed = parseErrorBody(text);
        if (RETRYABLE.includes(String(response.status)) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw error;
        }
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  /** Resolve the bearer token, collapsing concurrent refreshes (single-flight). */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    if (this.tokenPromise === null) {
      const pending = (async () => source())();
      this.tokenPromise = pending;
      const clear = (): void => {
        if (this.tokenPromise === pending) {
          this.tokenPromise = null;
        }
      };
      void pending.then(clear, clear);
    }
    return this.tokenPromise;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

for (const [method, path, operationId] of TABLE) {
  Object.defineProperty(OrchidClient.prototype, methodName(operationId), {
    value(this: OrchidClient, params?: unknown, bodyOrOptions?: unknown, maybeOptions?: unknown): Promise<unknown> {
      const input = (params ?? {}) as Record<string, unknown>;
      const pathParams: Record<string, PathValue> = {};
      const query: Record<string, QueryValue> = {};
      for (const [key, value] of Object.entries(input)) {
        if (path.includes(`{${key}}`)) {
          pathParams[key] = value as PathValue;
        } else if (value !== undefined) {
          query[ODATA[key] ?? key] = value as QueryValue;
        }
      }
      const write = method === "PUT";
      return this.request(
        method,
        path,
        pathParams,
        write ? bodyOrOptions : undefined,
        ((write ? maybeOptions : bodyOrOptions) ?? {}) as RequestOptions,
        query
      );
    },
    writable: true,
    configurable: true,
  });
}

/** Typed per-operation methods (erased from the emitted bundle). */
export interface OrchidClient {
  balancesGetForBillingPeriodByBillingAccount(
    params: BillingAccountPeriodParams,
    options?: RequestOptions
  ): Promise<Balance>;
  balancesGetByBillingAccount(params: BillingAccountParams, options?: RequestOptions): Promise<Balance>;
  reservationsDetailsListByReservationOrder(
    params: ReservationOrderParams & { readonly filter: string },
    options?: RequestOptions
  ): Promise<ReservationDetailsListResult>;
  reservationsSummariesListByReservationOrder(
    params: ReservationOrderParams & { readonly grain: "daily" | "monthly"; readonly filter?: string },
    options?: RequestOptions
  ): Promise<ReservationSummariesListResult>;
  reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationParams & { readonly filter: string },
    options?: RequestOptions
  ): Promise<ReservationDetailsListResult>;
  reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationParams & { readonly grain: "daily" | "monthly"; readonly filter?: string },
    options?: RequestOptions
  ): Promise<ReservationSummariesListResult>;
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  aggregatedCostGetForBillingPeriodByManagementGroup(
    params: ManagementGroupParams & { readonly billingPeriodName: string },
    options?: RequestOptions
  ): Promise<ManagementGroupAggregatedCostResult>;
  aggregatedCostGetByManagementGroup(
    params: ManagementGroupParams & { readonly filter?: string },
    options?: RequestOptions
  ): Promise<ManagementGroupAggregatedCostResult>;
  priceSheetGetByBillingPeriod(
    params: SubscriptionParams & { readonly billingPeriodName: string } & ListQuery,
    options?: RequestOptions
  ): Promise<PriceSheetResult>;
  forecastsList(
    params: SubscriptionParams & { readonly filter?: string },
    options?: RequestOptions
  ): Promise<ForecastsListResult>;
  priceSheetGet(params: SubscriptionParams & ListQuery, options?: RequestOptions): Promise<PriceSheetResult>;
  reservationRecommendationsList(
    params: SubscriptionParams & { readonly filter?: string },
    options?: RequestOptions
  ): Promise<ReservationRecommendationsListResult>;
  budgetsList(params: ScopeParams, options?: RequestOptions): Promise<BudgetsListResult>;
  budgetsDelete(params: BudgetParams, options?: RequestOptions): Promise<void>;
  budgetsGet(params: BudgetParams, options?: RequestOptions): Promise<Budget>;
  budgetsCreateOrUpdate(params: BudgetParams, body: Budget, options?: RequestOptions): Promise<Budget>;
  chargesListByScope(params: ScopeParams & { readonly filter?: string }, options?: RequestOptions): Promise<ChargeSummary>;
  marketplacesList(params: ScopeParams & ListQuery, options?: RequestOptions): Promise<MarketplacesListResult>;
  tagsGet(params: ScopeParams, options?: RequestOptions): Promise<TagsResult>;
  usageDetailsList(
    params: ScopeParams & ListQuery & { readonly metric?: "actualcost" | "amortizedcost" | "usage" },
    options?: RequestOptions
  ): Promise<UsageDetailsListResult>;
  usageDetailsDownload(
    params: ScopeParams & { readonly metric?: "actualcost" | "amortizedcost" | "usage"; readonly filter?: string },
    options?: RequestOptions
  ): Promise<UsageDetailsDownloadResponse>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/* ------------------------------------------------------------------ *
 * Hostile-input hardening layer.
 *
 * Every guard below is installed on the prototype of {@link OrchidClient}
 * so that all 22 table-driven operations share one audited transport path:
 * SSRF origin pinning, double-encoded path traversal, prototype pollution,
 * CRLF/header injection, oversized payloads and bearer-token redaction.
 * ------------------------------------------------------------------ */

/** Object keys able to mutate a prototype when merged into a plain object. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path, query or header parameter value. */
const MAX_PARAM_LENGTH = 2048;

/** Largest accepted JSON request body, in UTF-16 code units. */
const MAX_BODY_BYTES = 1_048_576;

/** Deepest accepted JSON request body. */
const MAX_BODY_DEPTH = 16;

/** Control characters that enable CRLF / NUL injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Decode a value up to four times so double-encoded traversal is exposed. */
function decodeLayers(text: string): string {
  let current = text;
  for (let pass = 0; pass < 4; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Reject traversal, encoded separators and control characters in a path value. */
function assertSafeParam(key: string, value: PathValue): void {
  const text = String(value);
  if (text.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  const decoded = decodeLayers(text);
  if (decoded.includes("..") || decoded.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(text) || CONTROL_CHARS.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  if (key !== RAW_PARAMS && decoded.includes("/")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

/** Reject unsafe names, oversized values and CRLF in the query string. */
function assertSafeQuery(query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter name: ${key}`);
    }
    if (value === undefined || value === null) {
      continue;
    }
    const items: readonly string[] = Array.isArray(value) ? value : [String(value)];
    for (const item of items) {
      if (item.length > MAX_PARAM_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (CONTROL_CHARS.test(item)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
    }
  }
}

/** Reject the top-level prototype-polluting keys of a plain record. */
function assertSafeKeys(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
  }
}

/** Iteratively reject prototype-polluting keys and unbounded nesting. */
function assertNoPollution(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  const stack: { readonly node: unknown; readonly depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      return;
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    const node = entry.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Unsafe object key: ${key}`);
        }
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Pin the base URL to an http(s) origin with no credentials and no traversal. */
function assertSafeBaseUrl(base: URL): void {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("URL credentials are not allowed");
  }
  if (base.pathname.split("/").includes("..")) {
    throw new Error("Unsafe base URL path");
  }
}

/** Bearer tokens seen by a client, kept off the object graph. */
const SECRETS: WeakMap<OrchidClient, Set<string>> = new WeakMap();

function secretsOf(client: OrchidClient): Set<string> {
  const existing = SECRETS.get(client);
  if (existing !== undefined) {
    return existing;
  }
  const created = new Set<string>();
  SECRETS.set(client, created);
  return created;
}

/** Replace every known secret inside a message with a stable marker. */
function redact(client: OrchidClient, message: string): string {
  let output = message;
  for (const secret of secretsOf(client)) {
    if (secret.length >= 6) {
      output = output.split(secret).join("[redacted]");
    }
  }
  return output;
}

/** Strip secrets from an error without losing its type or status. */
function redactError(client: OrchidClient, error: unknown): unknown {
  if (error instanceof ApiError) {
    const message = redact(client, error.message);
    return message === error.message ? error : new ApiError(message, error.status, error.body);
  }
  if (error instanceof Error) {
    const message = redact(client, error.message);
    if (message === error.message) {
      return error;
    }
    const replacement = new Error(message);
    replacement.name = error.name;
    return replacement;
  }
  return error;
}

type BuildUrlFn = (
  this: OrchidClient,
  pathTemplate: string,
  pathParams?: Record<string, PathValue>,
  query?: Record<string, QueryValue>
) => URL;

type RequestFn = (
  this: OrchidClient,
  method: string,
  pathTemplate: string,
  pathParams: Record<string, PathValue>,
  body: unknown,
  options: RequestOptions,
  extraQuery?: Record<string, QueryValue>
) => Promise<unknown>;

type ResolveTokenFn = (this: OrchidClient) => Promise<string | undefined>;

type OperationFn = (
  this: OrchidClient,
  params?: unknown,
  bodyOrOptions?: unknown,
  maybeOptions?: unknown
) => Promise<unknown>;

const originalBuildUrl = Object.getOwnPropertyDescriptor(OrchidClient.prototype, "buildUrl")?.value as
  | BuildUrlFn
  | undefined;

if (originalBuildUrl !== undefined) {
  Object.defineProperty(OrchidClient.prototype, "buildUrl", {
    value(
      this: OrchidClient,
      pathTemplate: string,
      pathParams: Record<string, PathValue> = {},
      query: Record<string, QueryValue> = {}
    ): URL {
      assertSafeBaseUrl(new URL(this.baseUrl));
      for (const [key, value] of Object.entries(pathParams)) {
        assertSafeParam(key, value);
      }
      assertSafeQuery(query);
      return originalBuildUrl.call(this, pathTemplate, pathParams, query);
    },
    writable: true,
    configurable: true,
  });
}

const originalRequest = Object.getOwnPropertyDescriptor(OrchidClient.prototype, "request")?.value as
  | RequestFn
  | undefined;

if (originalRequest !== undefined) {
  Object.defineProperty(OrchidClient.prototype, "request", {
    value(
      this: OrchidClient,
      method: string,
      pathTemplate: string,
      pathParams: Record<string, PathValue>,
      body: unknown,
      options: RequestOptions,
      extraQuery: Record<string, QueryValue> = {}
    ): Promise<unknown> {
      assertNoPollution(body);
      assertNoPollution(extraQuery);
      if (body !== undefined) {
        const payload = JSON.stringify(body);
        if (typeof payload === "string" && payload.length > MAX_BODY_BYTES) {
          throw new Error("Request body too large");
        }
      }
      return originalRequest
        .call(this, method, pathTemplate, pathParams, body, options, extraQuery)
        .catch((error: unknown) => {
          throw redactError(this, error);
        });
    },
    writable: true,
    configurable: true,
  });
}

const originalResolveToken = Object.getOwnPropertyDescriptor(OrchidClient.prototype, "resolveToken")?.value as
  | ResolveTokenFn
  | undefined;

if (originalResolveToken !== undefined) {
  Object.defineProperty(OrchidClient.prototype, "resolveToken", {
    value(this: OrchidClient): Promise<string | undefined> {
      return originalResolveToken.call(this).then((token) => {
        if (typeof token === "string" && token.length > 0) {
          secretsOf(this).add(token);
        }
        return token;
      });
    },
    writable: true,
    configurable: true,
  });
}

for (const [, , operationId] of TABLE) {
  const name = methodName(operationId);
  const original = Object.getOwnPropertyDescriptor(OrchidClient.prototype, name)?.value as OperationFn | undefined;
  if (original === undefined) {
    continue;
  }
  Object.defineProperty(OrchidClient.prototype, name, {
    value(this: OrchidClient, params?: unknown, bodyOrOptions?: unknown, maybeOptions?: unknown): Promise<unknown> {
      assertSafeKeys(params);
      return original.call(this, params, bodyOrOptions, maybeOptions);
    },
    writable: true,
    configurable: true,
  });
}
