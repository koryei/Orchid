/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/tenants", operationId: "Tenants_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListForBillingPeriodByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListForBillingPeriodByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", operationId: "Balances_GetForBillingPeriodByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", operationId: "Balances_GetByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", operationId: "ReservationsDetails_ListByReservationOrder" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", operationId: "ReservationsSummaries_ListByReservationOrder" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", operationId: "ReservationsDetails_ListByReservationOrderAndReservation" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", operationId: "ReservationsSummaries_ListByReservationOrderAndReservation" },
  { method: "GET", path: "/providers/Microsoft.Consumption/operations", operationId: "Operations_List" },
  { method: "GET", path: "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags", operationId: "Tags_Get" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", operationId: "AggregatedCost_GetByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByManagementGroup" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByBillingPeriod" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", operationId: "PriceSheet_GetByBillingPeriod" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByBillingPeriod" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets", operationId: "Budgets_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", operationId: "Forecasts_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", operationId: "PriceSheet_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", operationId: "ReservationRecommendations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets", operationId: "Budgets_ListByResourceGroupName" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_DeleteByResourceGroupName" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_GetByResourceGroupName" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_CreateOrUpdateByResourceGroupName" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag shared by every operation. */
export type Query = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as `api-version` (default `2018-10-01`). */
  apiVersion?: string;
  /** Bearer token for the Azure AD OAuth2 flow. */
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

/** Options accepted by {@link OrchidClient.request}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  query?: Query;
  body?: unknown;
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

/** Generic resource envelope shared by most Consumption responses. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** Generic paged list envelope. */
export interface ListResult<Item> {
  readonly value?: readonly Item[];
  readonly nextLink?: string;
}

/** Balance resource. */
export interface Balance extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Budget resource. */
export interface Budget extends Resource {
  readonly eTag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Charge summary resource. */
export interface ChargeSummary extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Marketplace usage record. */
export interface Marketplace extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Usage detail record. */
export interface UsageDetail extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Reservation detail record. */
export interface ReservationDetail extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Reservation summary record. */
export interface ReservationSummary extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Reservation recommendation record. */
export interface ReservationRecommendation extends Resource {
  readonly properties?: Record<string, unknown>;
  readonly sku?: string;
  readonly location?: string;
}

/** Price sheet resource. */
export interface PriceSheetResult extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Tenant detail resource. */
export interface Tenant extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Tag resource. */
export interface TagsResult extends Resource {
  readonly eTag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Aggregated cost resource. */
export interface ManagementGroupAggregatedCostResult extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: Record<string, unknown>;
}

/** Forecast resource. */
export interface Forecast extends Resource {
  readonly properties?: Record<string, unknown>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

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

function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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

/** Parse a `Retry-After` header (delta-seconds or HTTP date) into milliseconds. */
function parseRetryAfter(header: string | null): number {
  if (header === null) {
    return 0;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const at = Date.parse(trimmed);
  if (Number.isFinite(at)) {
    return Math.max(0, at - Date.now());
  }
  return 0;
}

function abortError(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  if (typeof reason === "string") {
    return new Error(reason);
  }
  return new Error("The operation was aborted");
}

function isAbortLike(error: unknown): boolean {
  if (error === null || typeof error !== "object") {
    return false;
  }
  const named = error as { name?: unknown; code?: unknown };
  return (
    named.name === "AbortError" ||
    named.name === "TimeoutError" ||
    named.code === "ABORT_ERR" ||
    named.code === "ETIMEDOUT"
  );
}

/** Sleep that rejects as soon as the caller aborts. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal === undefined) {
    return sleep(ms);
  }
  if (signal.aborted) {
    return Promise.reject(abortError(signal));
  }
  return new Promise<void>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const budgets = await client.budgetsList("subscription-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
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

  /**
   * Execute one operation: path templating, query encoding, retries and decoding.
   *
   * A caller abort is terminal: it is never retried and never masked by a
   * transport error. A per-attempt timeout is terminal as well and surfaces as
   * a `Request timed out after <n>ms` error, while 429/502/503/504 responses and
   * transport failures are retried with `Retry-After`-aware exponential backoff.
   */
  async request<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(pathTemplate, options.pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
    const caller = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (caller?.aborted) {
        throw abortError(caller);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${this.timeoutMs}ms`)), this.timeoutMs);
      const forwardAbort = (): void => controller.abort(caller?.reason ?? new Error("The operation was aborted"));
      caller?.addEventListener("abort", forwardAbort, { once: true });
      let retry: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          retry = this.retryDelay(response, attempt);
        } else {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (caller?.aborted) {
          throw abortError(caller);
        }
        if (controller.signal.aborted) {
          throw controller.signal.reason instanceof Error
            ? controller.signal.reason
            : new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        lastError = isAbortLike(error) ? new Error(`Request aborted: ${method} ${path}`) : error;
        if (attempt < this.maxRetries) {
          retry = this.baseDelayMs * 2 ** attempt;
        }
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }

      if (retry !== null) {
        await delay(retry, caller);
        continue;
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Retry delay in milliseconds, honouring `Retry-After` up to a bounded cap. */
  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter > 0) {
      return Math.min(retryAfter, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * 2 ** attempt;
  }

  /** `Tenants_Get` — gets a Tenant Properties. */
  tenantsGet(billingAccountId: string, billingProfileId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Tenant>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/tenants", { pathParams: { billingAccountId, billingProfileId }, query, ...options });
  }

  /** `Charges_ListForBillingPeriodByDepartment` — lists charges by departmentId and billing period. */
  chargesListForBillingPeriodByDepartment(billingAccountId: string, departmentId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ChargeSummary> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, departmentId, billingPeriodName }, query, ...options });
  }

  /** `Charges_ListByDepartment` — lists charges by departmentId. */
  chargesListByDepartment(billingAccountId: string, departmentId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ChargeSummary>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, departmentId }, query, ...options });
  }

  /** `Charges_ListForBillingPeriodByEnrollmentAccount` — lists charges by enrollmentAccountId and billing period. */
  chargesListForBillingPeriodByEnrollmentAccount(billingAccountId: string, enrollmentAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ChargeSummary> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, enrollmentAccountId, billingPeriodName }, query, ...options });
  }

  /** `Charges_ListByEnrollmentAccount` — lists charges by enrollmentAccountId. */
  chargesListByEnrollmentAccount(billingAccountId: string, enrollmentAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ChargeSummary>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, enrollmentAccountId }, query, ...options });
  }

  /** `Balances_GetForBillingPeriodByBillingAccount` — balances for a billing period. */
  balancesGetForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, options: RequestOptions = {}): Promise<Balance> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", { pathParams: { billingAccountId, billingPeriodName }, ...options });
  }

  /** `Marketplaces_ListForBillingPeriodByBillingAccount` — marketplaces by billing period. */
  marketplacesListForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { billingAccountId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByBillingAccount` — usage details by billing period. */
  usageDetailsListForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { billingAccountId, billingPeriodName }, query, ...options });
  }

  /** `Balances_GetByBillingAccount` — balances for a billing account. */
  balancesGetByBillingAccount(billingAccountId: string, options: RequestOptions = {}): Promise<Balance> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", { pathParams: { billingAccountId }, ...options });
  }

  /** `Marketplaces_ListByBillingAccount` — marketplaces for a billing account. */
  marketplacesListByBillingAccount(billingAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { billingAccountId }, query, ...options });
  }

  /** `UsageDetails_ListByBillingAccount` — usage details for a billing account. */
  usageDetailsListByBillingAccount(billingAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { billingAccountId }, query, ...options });
  }

  /** `Marketplaces_ListForBillingPeriodByDepartment` — marketplaces by billing period and department. */
  marketplacesListForBillingPeriodByDepartment(departmentId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { departmentId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByDepartment` — usage details by billing period and department. */
  usageDetailsListForBillingPeriodByDepartment(departmentId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { departmentId, billingPeriodName }, query, ...options });
  }

  /** `Marketplaces_ListByDepartment` — marketplaces for a department. */
  marketplacesListByDepartment(departmentId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { departmentId }, query, ...options });
  }

  /** `UsageDetails_ListByDepartment` — usage details for a department. */
  usageDetailsListByDepartment(departmentId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { departmentId }, query, ...options });
  }

  /** `Marketplaces_ListForBillingPeriodByEnrollmentAccount` — marketplaces by billing period and enrollment account. */
  marketplacesListForBillingPeriodByEnrollmentAccount(enrollmentAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { enrollmentAccountId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByEnrollmentAccount` — usage details by billing period and enrollment account. */
  usageDetailsListForBillingPeriodByEnrollmentAccount(enrollmentAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { enrollmentAccountId, billingPeriodName }, query, ...options });
  }

  /** `Marketplaces_ListByEnrollmentAccount` — marketplaces for an enrollment account. */
  marketplacesListByEnrollmentAccount(enrollmentAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { enrollmentAccountId }, query, ...options });
  }

  /** `UsageDetails_ListByEnrollmentAccount` — usage details for an enrollment account. */
  usageDetailsListByEnrollmentAccount(enrollmentAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { enrollmentAccountId }, query, ...options });
  }

  /** `ReservationsDetails_ListByReservationOrder` — reservation details for a reservation order. */
  reservationsDetailsListByReservationOrder(reservationOrderId: string, filter: string, options: RequestOptions = {}): Promise<ListResult<ReservationDetail>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", { pathParams: { reservationOrderId }, query: { $filter: filter }, ...options });
  }

  /** `ReservationsSummaries_ListByReservationOrder` — reservation summaries for a reservation order. */
  reservationsSummariesListByReservationOrder(reservationOrderId: string, grain: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ReservationSummary>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", { pathParams: { reservationOrderId }, query: { grain, ...query }, ...options });
  }

  /** `ReservationsDetails_ListByReservationOrderAndReservation` — reservation details for one reservation. */
  reservationsDetailsListByReservationOrderAndReservation(reservationOrderId: string, reservationId: string, filter: string, options: RequestOptions = {}): Promise<ListResult<ReservationDetail>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", { pathParams: { reservationOrderId, reservationId }, query: { $filter: filter }, ...options });
  }

  /** `ReservationsSummaries_ListByReservationOrderAndReservation` — reservation summaries for one reservation. */
  reservationsSummariesListByReservationOrderAndReservation(reservationOrderId: string, reservationId: string, grain: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ReservationSummary>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", { pathParams: { reservationOrderId, reservationId }, query: { grain, ...query }, ...options });
  }

  /** `Operations_List` — lists all available consumption REST API operations. */
  operationsList(): Promise<ListResult<Operation>> {
    return this.request("GET", "/providers/Microsoft.Consumption/operations");
  }

  /** `Tags_Get` — all available tag keys for a billing account. */
  tagsGet(billingAccountId: string): Promise<TagsResult> {
    return this.request("GET", "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags", { pathParams: { billingAccountId } });
  }

  /** `AggregatedCost_GetForBillingPeriodByManagementGroup` — aggregate cost by billing period. */
  aggregatedCostGetForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string): Promise<ManagementGroupAggregatedCostResult> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", { pathParams: { managementGroupId, billingPeriodName } });
  }

  /** `Marketplaces_ListForBillingPeriodByManagementGroup` — marketplaces by billing period and management group. */
  marketplacesListForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { managementGroupId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByManagementGroup` — usage details by billing period and management group. */
  usageDetailsListForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { managementGroupId, billingPeriodName }, query, ...options });
  }

  /** `AggregatedCost_GetByManagementGroup` — aggregate cost for the current billing period. */
  aggregatedCostGetByManagementGroup(managementGroupId: string, query: Query = {}, options: RequestOptions = {}): Promise<ManagementGroupAggregatedCostResult> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", { pathParams: { managementGroupId }, query, ...options });
  }

  /** `Marketplaces_ListByManagementGroup` — marketplaces for a management group. */
  marketplacesListByManagementGroup(managementGroupId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { managementGroupId }, query, ...options });
  }

  /** `UsageDetails_ListByManagementGroup` — usage details for a management group. */
  usageDetailsListByManagementGroup(managementGroupId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { managementGroupId }, query, ...options });
  }

  /** `Marketplaces_ListByBillingPeriod` — marketplaces by billing period and subscription. */
  marketplacesListByBillingPeriod(subscriptionId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { subscriptionId, billingPeriodName }, query, ...options });
  }

  /** `PriceSheet_GetByBillingPeriod` — price sheet by subscription and billing period. */
  priceSheetGetByBillingPeriod(subscriptionId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<PriceSheetResult> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", { pathParams: { subscriptionId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListByBillingPeriod` — usage details by billing period. */
  usageDetailsListByBillingPeriod(subscriptionId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { subscriptionId, billingPeriodName }, query, ...options });
  }

  /** `Budgets_List` — lists all budgets for a subscription. */
  budgetsList(subscriptionId: string): Promise<ListResult<Budget>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets", { pathParams: { subscriptionId } });
  }

  /** `Budgets_Delete` — deletes a budget. */
  budgetsDelete(subscriptionId: string, budgetName: string): Promise<void> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, budgetName } });
  }

  /** `Budgets_Get` — gets a budget by name. */
  budgetsGet(subscriptionId: string, budgetName: string): Promise<Budget> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, budgetName } });
  }

  /** `Budgets_CreateOrUpdate` — creates or updates a budget. */
  budgetsCreateOrUpdate(subscriptionId: string, budgetName: string, body: Budget): Promise<Budget> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, budgetName }, body });
  }

  /** `Forecasts_List` — lists forecast charges by subscription. */
  forecastsList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Forecast>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `Marketplaces_List` — marketplaces for a subscription. */
  marketplacesList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `PriceSheet_Get` — price sheet for a subscription. */
  priceSheetGet(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<PriceSheetResult> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `ReservationRecommendations_List` — reserved instance purchase recommendations. */
  reservationRecommendationsList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ReservationRecommendation>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `UsageDetails_List` — usage details for a subscription. */
  usageDetailsList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `Budgets_ListByResourceGroupName` — budgets of a resource group. */
  budgetsListByResourceGroupName(subscriptionId: string, resourceGroupName: string): Promise<ListResult<Budget>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets", { pathParams: { subscriptionId, resourceGroupName } });
  }

  /** `Budgets_DeleteByResourceGroupName` — deletes a resource group budget. */
  budgetsDeleteByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string): Promise<void> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, resourceGroupName, budgetName } });
  }

  /** `Budgets_GetByResourceGroupName` — gets a resource group budget. */
  budgetsGetByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string): Promise<Budget> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, resourceGroupName, budgetName } });
  }

  /** `Budgets_CreateOrUpdateByResourceGroupName` — creates or updates a resource group budget. */
  budgetsCreateOrUpdateByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string, body: Budget): Promise<Budget> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, resourceGroupName, budgetName }, body });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
