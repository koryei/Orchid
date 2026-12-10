/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management client
 * (`apisguru-apis-azure.com-consumption-2017-11-30-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Consumption/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_List",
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

/** Granularity of reservation summaries. */
export type DataGrain = "daily" | "monthly";

/** The Resource model definition shared by every consumption resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response indicating the service could not process the request. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** The properties of the meter detail. */
export interface MeterDetails {
  readonly meterCategory?: string;
  readonly meterLocation?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly pretaxStandardRate?: number;
  readonly totalIncludedQuantity?: number;
  readonly unit?: string;
}

/** Display metadata of one Consumption REST API operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of listing consumption operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties of a reservation details record. */
export interface ReservationDetailsProperties {
  readonly instanceId?: string;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly totalReservedQuantity?: number;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** A reservation details resource. */
export interface ReservationDetails extends Resource {
  readonly properties?: ReservationDetailsProperties;
}

/** Result of listing reservation details. */
export interface ReservationDetailsListResult {
  readonly value?: readonly ReservationDetails[];
}

/** The properties of a reservation summaries record. */
export interface ReservationSummariesProperties {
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

/** A reservation summaries resource. */
export interface ReservationSummaries extends Resource {
  readonly properties?: ReservationSummariesProperties;
}

/** Result of listing reservation summaries. */
export interface ReservationSummariesListResult {
  readonly value?: readonly ReservationSummaries[];
}

/** The properties of a usage detail record. */
export interface UsageDetailProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billableQuantity?: number;
  readonly billingPeriodId?: string;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceLocation?: string;
  readonly instanceName?: string;
  readonly invoiceId?: string;
  readonly isEstimated?: boolean;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly pretaxCost?: number;
  readonly product?: string;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `ReservationsDetails_List`. */
export interface ReservationsDetailsListParams {
  /** Reservation scope, e.g. `providers/Microsoft.Capacity/reservationorders/{id}`. */
  scope: string;
  /** Date range filter on `properties/UsageDate` (`ge` / `le`). */
  filter: string;
  apiVersion?: string;
}

/** Options accepted by `ReservationsSummaries_List`. */
export interface ReservationsSummariesListParams {
  /** Reservation scope, e.g. `providers/Microsoft.Capacity/reservationorders/{id}`. */
  scope: string;
  grain: DataGrain;
  /** Required only for daily grain: date range on `properties/UsageDate`. */
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `UsageDetails_List`. */
export interface UsageDetailsListParams {
  /** `subscriptions/{id}` or `subscriptions/{id}/providers/Microsoft.Billing/billingPeriods/{name}`. */
  scope: string;
  expand?: string;
  filter?: string;
  skiptoken?: string;
  /** Limit to the most recent N usage details (1..1000). */
  top?: number;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-11-30";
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
  return encodeURIComponent(value);
}

/**
 * Encode a multi-segment scope while keeping its `/` separators intact
 * (the OpenAPI document marks `scope` with `x-ms-skip-url-encoding`).
 */
function encodeScope(scope: string): string {
  const trimmed = scope.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  return trimmed
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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
 * const operations = await client.operationsList();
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

  /** `GET /providers/Microsoft.Consumption/operations` — list available Consumption REST API operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Consumption/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.Consumption/reservationDetails` — list
   * reservation details for the provided date range.
   */
  async reservationsDetailsList(
    params: ReservationsDetailsListParams,
    options: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    const path = `/${encodeScope(params.scope)}/providers/Microsoft.Consumption/reservationDetails`;
    return this.request<ReservationDetailsListResult>(
      "GET",
      path,
      {
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.Consumption/reservationSummaries` — list
   * reservation summaries at daily or monthly grain.
   */
  async reservationsSummariesList(
    params: ReservationsSummariesListParams,
    options: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    const path = `/${encodeScope(params.scope)}/providers/Microsoft.Consumption/reservationSummaries`;
    return this.request<ReservationSummariesListResult>(
      "GET",
      path,
      {
        grain: params.grain,
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.Consumption/usageDetails` — list usage
   * details for a scope by billing period.
   */
  async usageDetailsList(
    params: UsageDetailsListParams,
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = `/${encodeScope(params.scope)}/providers/Microsoft.Consumption/usageDetails`;
    return this.request<UsageDetailsListResult>(
      "GET",
      path,
      {
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skiptoken,
        $top: params.top,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
