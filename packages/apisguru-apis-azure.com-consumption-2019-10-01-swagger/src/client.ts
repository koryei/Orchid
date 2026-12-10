/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2019-10-01-swagger`).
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
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary",
    operationId: "Credits_Get",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events",
    operationId: "Events_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots",
    operationId: "Lots_List",
  },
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
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationTransactions",
    operationId: "ReservationTransactions_List",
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
    operationId: "Charges_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/marketplaces",
    operationId: "Marketplaces_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/reservationRecommendations",
    operationId: "ReservationRecommendations_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_List",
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

/** A path parameter value (string or number). */
export type PathValue = string | number;

/** Azure amount with currency. */
export interface Amount {
  readonly currency?: string;
  readonly value?: number;
}

/** Generic Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** Generic ARM paged list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Operation descriptor returned by `Operations_List`. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-10-01";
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

function encodePathValue(value: PathValue): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const balances = await client.balancesGetByBillingAccount({ billingAccountId: "123456" });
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // --- Credits -------------------------------------------------------------

  /** `GET .../credits/balanceSummary` — credit summary by billing account and profile. */
  creditsGet(
    params: { billingAccountId: PathValue; billingProfileId: PathValue },
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${encodePathValue(params.billingAccountId)}/billingProfiles/${encodePathValue(params.billingProfileId)}/providers/Microsoft.Consumption/credits/balanceSummary`,
      {},
      options
    );
  }

  // --- Events --------------------------------------------------------------

  /** `GET .../events` — list events by billing account and profile for a date range. */
  eventsList(
    params: {
      billingAccountId: PathValue;
      billingProfileId: PathValue;
      startDate: string;
      endDate: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${encodePathValue(params.billingAccountId)}/billingProfiles/${encodePathValue(params.billingProfileId)}/providers/Microsoft.Consumption/events`,
      { startDate: params.startDate, endDate: params.endDate },
      options
    );
  }

  // --- Lots ----------------------------------------------------------------

  /** `GET .../lots` — list lots by billing account and profile. */
  lotsList(
    params: { billingAccountId: PathValue; billingProfileId: PathValue },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${encodePathValue(params.billingAccountId)}/billingProfiles/${encodePathValue(params.billingProfileId)}/providers/Microsoft.Consumption/lots`,
      {},
      options
    );
  }

  // --- Balances ------------------------------------------------------------

  /** `GET .../billingPeriods/{billingPeriodName}/balances` — balances by billing period. */
  balancesGetForBillingPeriodByBillingAccount(
    params: { billingAccountId: PathValue; billingPeriodName: PathValue },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${encodePathValue(params.billingAccountId)}/providers/Microsoft.Billing/billingPeriods/${encodePathValue(params.billingPeriodName)}/providers/Microsoft.Consumption/balances`,
      {},
      options
    );
  }

  /** `GET .../balances` — balances by billing account. */
  balancesGetByBillingAccount(
    params: { billingAccountId: PathValue },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${encodePathValue(params.billingAccountId)}/providers/Microsoft.Consumption/balances`,
      {},
      options
    );
  }

  // --- Reservation transactions -------------------------------------------

  /** `GET .../reservationTransactions` — reservation transactions on billing account scope. */
  reservationTransactionsList(
    params: { billingAccountId: PathValue; filter?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Billing/billingAccounts/${encodePathValue(params.billingAccountId)}/providers/Microsoft.Consumption/reservationTransactions`,
      { $filter: params.filter },
      options
    );
  }

  // --- Reservation details / summaries by reservation order ----------------

  /** `GET .../reservationorders/{reservationOrderId}/.../reservationDetails`. */
  reservationsDetailsListByReservationOrder(
    params: { reservationOrderId: PathValue; filter: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${encodePathValue(params.reservationOrderId)}/providers/Microsoft.Consumption/reservationDetails`,
      { $filter: params.filter },
      options
    );
  }

  /** `GET .../reservationorders/{reservationOrderId}/.../reservationSummaries`. */
  reservationsSummariesListByReservationOrder(
    params: { reservationOrderId: PathValue; grain: "daily" | "monthly"; filter?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${encodePathValue(params.reservationOrderId)}/providers/Microsoft.Consumption/reservationSummaries`,
      { grain: params.grain, $filter: params.filter },
      options
    );
  }

  /** `GET .../reservationorders/{reservationOrderId}/reservations/{reservationId}/.../reservationDetails`. */
  reservationsDetailsListByReservationOrderAndReservation(
    params: { reservationOrderId: PathValue; reservationId: PathValue; filter: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${encodePathValue(params.reservationOrderId)}/reservations/${encodePathValue(params.reservationId)}/providers/Microsoft.Consumption/reservationDetails`,
      { $filter: params.filter },
      options
    );
  }

  /** `GET .../reservationorders/{reservationOrderId}/reservations/{reservationId}/.../reservationSummaries`. */
  reservationsSummariesListByReservationOrderAndReservation(
    params: {
      reservationOrderId: PathValue;
      reservationId: PathValue;
      grain: "daily" | "monthly";
      filter?: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/providers/Microsoft.Capacity/reservationorders/${encodePathValue(params.reservationOrderId)}/reservations/${encodePathValue(params.reservationId)}/providers/Microsoft.Consumption/reservationSummaries`,
      { grain: params.grain, $filter: params.filter },
      options
    );
  }

  // --- Operations ----------------------------------------------------------

  /** `GET /providers/Microsoft.Consumption/operations` — available REST API operations. */
  operationsList(options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request("GET", "/providers/Microsoft.Consumption/operations", {}, options);
  }

  // --- Aggregated cost -----------------------------------------------------

  /** `GET .../managementGroups/{managementGroupId}/.../billingPeriods/{billingPeriodName}/.../aggregatedcost`. */
  aggregatedCostGetForBillingPeriodByManagementGroup(
    params: { managementGroupId: PathValue; billingPeriodName: PathValue },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/providers/Microsoft.Management/managementGroups/${encodePathValue(params.managementGroupId)}/providers/Microsoft.Billing/billingPeriods/${encodePathValue(params.billingPeriodName)}/Microsoft.Consumption/aggregatedcost`,
      {},
      options
    );
  }

  /** `GET .../managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`. */
  aggregatedCostGetByManagementGroup(
    params: { managementGroupId: PathValue; filter?: string },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/providers/Microsoft.Management/managementGroups/${encodePathValue(params.managementGroupId)}/providers/Microsoft.Consumption/aggregatedcost`,
      { $filter: params.filter },
      options
    );
  }

  // --- Price sheet ---------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/.../billingPeriods/{billingPeriodName}/.../pricesheets/default`. */
  priceSheetGetByBillingPeriod(
    params: {
      subscriptionId: PathValue;
      billingPeriodName: PathValue;
      expand?: string;
      skiptoken?: string;
      top?: number;
    },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/subscriptions/${encodePathValue(params.subscriptionId)}/providers/Microsoft.Billing/billingPeriods/${encodePathValue(params.billingPeriodName)}/providers/Microsoft.Consumption/pricesheets/default`,
      { $expand: params.expand, $skiptoken: params.skiptoken, $top: params.top },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`. */
  forecastsList(
    params: { subscriptionId: PathValue; filter?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/subscriptions/${encodePathValue(params.subscriptionId)}/providers/Microsoft.Consumption/forecasts`,
      { $filter: params.filter },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`. */
  priceSheetGet(
    params: { subscriptionId: PathValue; expand?: string; skiptoken?: string; top?: number },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/subscriptions/${encodePathValue(params.subscriptionId)}/providers/Microsoft.Consumption/pricesheets/default`,
      { $expand: params.expand, $skiptoken: params.skiptoken, $top: params.top },
      options
    );
  }

  // --- Budgets -------------------------------------------------------------

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets` — list budgets for a scope. */
  budgetsList(params: { scope: string }, options: RequestOptions = {}): Promise<ListResult<Resource>> {
    return this.request("GET", `/${params.scope}/providers/Microsoft.Consumption/budgets`, {}, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  budgetsDelete(
    params: { scope: string; budgetName: PathValue },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      `/${params.scope}/providers/Microsoft.Consumption/budgets/${encodePathValue(params.budgetName)}`,
      {},
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  budgetsGet(
    params: { scope: string; budgetName: PathValue },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/budgets/${encodePathValue(params.budgetName)}`,
      {},
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  budgetsCreateOrUpdate(
    params: { scope: string; budgetName: PathValue; body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request(
      "PUT",
      `/${params.scope}/providers/Microsoft.Consumption/budgets/${encodePathValue(params.budgetName)}`,
      {},
      options,
      params.body
    );
  }

  // --- Charges / marketplaces / reservations / tags / usage ---------------

  /** `GET /{scope}/providers/Microsoft.Consumption/charges`. */
  chargesList(
    params: {
      scope: string;
      startDate?: string;
      endDate?: string;
      filter?: string;
      apply?: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/charges`,
      {
        startDate: params.startDate,
        endDate: params.endDate,
        $filter: params.filter,
        $apply: params.apply,
      },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/marketplaces`. */
  marketplacesList(
    params: { scope: string; filter?: string; top?: number; skiptoken?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/marketplaces`,
      { $filter: params.filter, $top: params.top, $skiptoken: params.skiptoken },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/reservationDetails`. */
  reservationsDetailsList(
    params: { scope: string; startDate?: string; endDate?: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/reservationDetails`,
      { startDate: params.startDate, endDate: params.endDate, $filter: params.filter },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/reservationRecommendations`. */
  reservationRecommendationsList(
    params: { scope: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/reservationRecommendations`,
      { $filter: params.filter },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/reservationSummaries`. */
  reservationsSummariesList(
    params: {
      scope: string;
      grain: "daily" | "monthly";
      startDate?: string;
      endDate?: string;
      filter?: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/reservationSummaries`,
      {
        grain: params.grain,
        startDate: params.startDate,
        endDate: params.endDate,
        $filter: params.filter,
      },
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/tags` — available tag keys. */
  tagsGet(params: { scope: string }, options: RequestOptions = {}): Promise<Resource> {
    return this.request("GET", `/${params.scope}/providers/Microsoft.Consumption/tags`, {}, options);
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/usageDetails`. */
  usageDetailsList(
    params: {
      scope: string;
      expand?: string;
      filter?: string;
      skiptoken?: string;
      top?: number;
      metric?: "actualcost" | "amortizedcost" | "usage";
    },
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.request(
      "GET",
      `/${params.scope}/providers/Microsoft.Consumption/usageDetails`,
      {
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skiptoken,
        $top: params.top,
        metric: params.metric,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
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
