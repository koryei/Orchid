/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2019-06-01-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
    operationId: "Balances_GetForBillingPeriodByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
    operationId: "Balances_GetByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationTransactions",
    operationId: "ReservationTransactions_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/microsoft.consumption/ReservationRecommendations",
    operationId: "ReservationRecommendations_ListByBillingAccountId",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_ListByReservationOrder",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_ListByReservationOrder",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Consumption/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
    operationId: "AggregatedCost_GetByManagementGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_GetByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
    operationId: "Forecasts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
    operationId: "ReservationRecommendations_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/budgets",
    operationId: "Budgets_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/charges",
    operationId: "Charges_ListByScope",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/marketplaces",
    operationId: "Marketplaces_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/tags",
    operationId: "Tags_Get",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The API version pinned by the OpenAPI document. */
export const API_VERSION = "2019-06-01";

/** Loose JSON value type used for unmodelled response payloads. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** `$filter` expression for reservation details/summaries and transactions. */
export type ODataFilter = string;

/** Grain accepted by the reservation summaries operations. */
export type DataGrain = "daily" | "monthly";

/** Metric selector accepted by `UsageDetails_List`. */
export type MetricType = "actualcost" | "amortizedcost" | "usage";

/** Common query parameters shared by every operation. */
export interface CommonQuery {
  /** Overrides the client-level API version. */
  apiVersion?: string;
  /** OData `$filter` expression. */
  filter?: ODataFilter;
  /** OData `$expand` expression. */
  expand?: string;
  /** Continuation token from a previous `nextLink`. */
  skiptoken?: string;
  /** Maximum number of results to return. */
  top?: number;
}

/** Path parameters for the billing-account scoped operations. */
export interface BillingAccountParams extends CommonQuery {
  billingAccountId: string;
}

/** Path parameters for the billing-account + billing-period operations. */
export interface BillingAccountPeriodParams extends BillingAccountParams {
  billingPeriodName: string;
}

/** Path parameters for the reservation-order scoped operations. */
export interface ReservationOrderParams extends CommonQuery {
  reservationOrderId: string;
  grain?: DataGrain;
}

/** Path parameters for the reservation scoped operations. */
export interface ReservationParams extends ReservationOrderParams {
  reservationId: string;
}

/** Path parameters for the management-group scoped operations. */
export interface ManagementGroupParams extends CommonQuery {
  managementGroupId: string;
}

/** Path parameters for the subscription scoped operations. */
export interface SubscriptionParams extends CommonQuery {
  subscriptionId: string;
}

/** Path parameters for the subscription + billing-period price sheet. */
export interface SubscriptionPeriodParams extends SubscriptionParams {
  billingPeriodName: string;
}

/** Path parameters for the scope based operations. */
export interface ScopeParams extends CommonQuery {
  scope: string;
  metric?: MetricType;
}

/** Path parameters for the scope + budget-name operations. */
export interface ScopeBudgetParams extends Omit<ScopeParams, "metric"> {
  budgetName: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link ConsumptionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function segment(value: string): string {
  return encodeURIComponent(value);
}

function assignQuery(target: Record<string, QueryValue>, source: CommonQuery): Record<string, QueryValue> {
  target["$filter"] = source.filter;
  target["$expand"] = source.expand;
  target["$skiptoken"] = source.skiptoken;
  target["$top"] = source.top;
  return target;
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new ConsumptionClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.operationsList();
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /** `Balances_GetForBillingPeriodByBillingAccount` — balance for a billing period. */
  async balancesGetForBillingPeriodByBillingAccount(
    params: BillingAccountPeriodParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${segment(params.billingAccountId)}/providers/Microsoft.Billing/billingPeriods/${segment(params.billingPeriodName)}/providers/Microsoft.Consumption/balances`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Balances_GetByBillingAccount` — balance for a billing account. */
  async balancesGetByBillingAccount(
    params: BillingAccountParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${segment(params.billingAccountId)}/providers/Microsoft.Consumption/balances`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationsDetails_ListByBillingAccountId` — reservation details by date range. */
  async reservationsDetailsListByBillingAccountId(
    params: BillingAccountParams & { filter: ODataFilter },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${segment(params.billingAccountId)}/providers/Microsoft.Consumption/reservationDetails`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationsSummaries_ListByBillingAccountId` — daily or monthly summaries. */
  async reservationsSummariesListByBillingAccountId(
    params: BillingAccountParams & { grain: DataGrain },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const query = assignQuery({ grain: params.grain }, params);
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${segment(params.billingAccountId)}/providers/Microsoft.Consumption/reservationSummaries`,
      this.withVersion(params, query),
      options
    );
  }

  /** `ReservationTransactions_ListByBillingAccountId` — reservation transactions. */
  async reservationTransactionsListByBillingAccountId(
    params: BillingAccountParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${segment(params.billingAccountId)}/providers/Microsoft.Consumption/reservationTransactions`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationRecommendations_ListByBillingAccountId` — RI purchase recommendations. */
  async reservationRecommendationsListByBillingAccountId(
    params: BillingAccountParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${segment(params.billingAccountId)}/providers/microsoft.consumption/ReservationRecommendations`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationsDetails_ListByReservationOrder` — reservation order details. */
  async reservationsDetailsListByReservationOrder(
    params: ReservationOrderParams & { filter: ODataFilter },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${segment(params.reservationOrderId)}/providers/Microsoft.Consumption/reservationDetails`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationsSummaries_ListByReservationOrder` — reservation order summaries. */
  async reservationsSummariesListByReservationOrder(
    params: ReservationOrderParams & { grain: DataGrain },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const query = assignQuery({ grain: params.grain }, params);
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${segment(params.reservationOrderId)}/providers/Microsoft.Consumption/reservationSummaries`,
      this.withVersion(params, query),
      options
    );
  }

  /** `ReservationsDetails_ListByReservationOrderAndReservation`. */
  async reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationParams & { filter: ODataFilter },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${segment(params.reservationOrderId)}/reservations/${segment(params.reservationId)}/providers/Microsoft.Consumption/reservationDetails`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationsSummaries_ListByReservationOrderAndReservation`. */
  async reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationParams & { grain: DataGrain },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const query = assignQuery({ grain: params.grain }, params);
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${segment(params.reservationOrderId)}/reservations/${segment(params.reservationId)}/providers/Microsoft.Consumption/reservationSummaries`,
      this.withVersion(params, query),
      options
    );
  }

  /** `Operations_List` — all available consumption REST API operations. */
  async operationsList(params: CommonQuery = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/providers/Microsoft.Consumption/operations",
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `AggregatedCost_GetForBillingPeriodByManagementGroup`. */
  async aggregatedCostGetForBillingPeriodByManagementGroup(
    params: ManagementGroupParams & { billingPeriodName: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Management/managementGroups/${segment(params.managementGroupId)}/providers/Microsoft.Billing/billingPeriods/${segment(params.billingPeriodName)}/Microsoft.Consumption/aggregatedcost`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `AggregatedCost_GetByManagementGroup` — aggregate cost for the current period. */
  async aggregatedCostGetByManagementGroup(
    params: ManagementGroupParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/providers/Microsoft.Management/managementGroups/${segment(params.managementGroupId)}/providers/Microsoft.Consumption/aggregatedcost`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `PriceSheet_GetByBillingPeriod` — price sheet for a subscription and period. */
  async priceSheetGetByBillingPeriod(
    params: SubscriptionPeriodParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/subscriptions/${segment(params.subscriptionId)}/providers/Microsoft.Billing/billingPeriods/${segment(params.billingPeriodName)}/providers/Microsoft.Consumption/pricesheets/default`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Forecasts_List` — forecast charges for a subscription. */
  async forecastsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/subscriptions/${segment(params.subscriptionId)}/providers/Microsoft.Consumption/forecasts`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `PriceSheet_Get` — price sheet for a subscription. */
  async priceSheetGet(params: SubscriptionParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/subscriptions/${segment(params.subscriptionId)}/providers/Microsoft.Consumption/pricesheets/default`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `ReservationRecommendations_List` — RI recommendations for a subscription. */
  async reservationRecommendationsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      `/subscriptions/${segment(params.subscriptionId)}/providers/Microsoft.Consumption/reservationRecommendations`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Budgets_List` — all budgets for a scope. */
  async budgetsList(params: ScopeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/budgets`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Budgets_Delete` — delete a budget. */
  async budgetsDelete(params: ScopeBudgetParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "DELETE",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/budgets/${segment(params.budgetName)}`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Budgets_Get` — get a budget by name. */
  async budgetsGet(params: ScopeBudgetParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/budgets/${segment(params.budgetName)}`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Budgets_CreateOrUpdate` — create or replace a budget. */
  async budgetsCreateOrUpdate(
    params: ScopeBudgetParams,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "PUT",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/budgets/${segment(params.budgetName)}`,
      this.withVersion(params, assignQuery({}, params)),
      options,
      body
    );
  }

  /** `Charges_ListByScope` — charges for a scope. */
  async chargesListByScope(params: ScopeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/charges`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Marketplaces_List` — marketplace charges for a scope. */
  async marketplacesList(params: ScopeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/marketplaces`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `Tags_Get` — all available tag keys for a scope. */
  async tagsGet(params: ScopeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/tags`,
      this.withVersion(params, assignQuery({}, params)),
      options
    );
  }

  /** `UsageDetails_List` — usage details for a scope. */
  async usageDetailsList(params: ScopeParams, options: RequestOptions = {}): Promise<JsonValue> {
    const query = assignQuery({ metric: params.metric }, params);
    return this.request(
      "GET",
      `/${scopePath(params.scope)}/providers/Microsoft.Consumption/usageDetails`,
      this.withVersion(params, query),
      options
    );
  }

  private withVersion(
    params: { apiVersion?: string },
    query: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    query["api-version"] = params.apiVersion ?? API_VERSION;
    return query;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: JsonValue
  ): Promise<JsonValue> {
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
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as JsonValue;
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

/**
 * Normalizes a scope path. Scope values are already URL paths
 * (`x-ms-skip-url-encoding`), so only leading/trailing slashes are trimmed and
 * each segment is percent-encoded to block traversal.
 */
function scopePath(scope: string): string {
  const trimmed = scope.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("scope must not be empty");
  }
  return trimmed.split("/").map((part) => encodeURIComponent(part)).join("/");
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
