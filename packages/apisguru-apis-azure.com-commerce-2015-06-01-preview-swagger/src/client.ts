/**
 * Zero-dependency TypeScript SDK for the Azure Commerce Management API
 * (`apisguru-apis-azure.com-commerce-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the rate card resource. */
export const RATE_CARD_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Commerce/RateCard";

/** Path of the usage aggregates collection. */
export const USAGE_AGGREGATES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Commerce/UsageAggregates";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RATE_CARD_PATH, operationId: "RateCard_Get" },
  { method: "GET", path: USAGE_AGGREGATES_PATH, operationId: "UsageAggregates_List" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Aggregation granularity of usage data. */
export type AggregationGranularity = "Daily" | "Hourly";

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Key-value pairs of instance details in the legacy format. */
export interface InfoField {
  readonly project?: string;
}

/** Detailed information about a meter. */
export interface MeterInfo {
  readonly EffectiveDate?: string;
  readonly IncludedQuantity?: number;
  readonly MeterCategory?: string;
  readonly MeterId?: string;
  readonly MeterName?: string;
  readonly MeterRates?: Record<string, number>;
  readonly MeterRegion?: string;
  readonly MeterSubCategory?: string;
  readonly MeterTags?: readonly string[];
  readonly Unit?: string;
}

/** Describes an offer term discriminated by `Name`. */
export interface OfferTermInfo {
  readonly EffectiveDate?: string;
  readonly Name?: "Recurring Charge" | "Monetary Commitment" | "Monetary Credit";
}

/** Indicates that a monetary commitment is required for this offer. */
export interface MonetaryCommitment extends OfferTermInfo {
  readonly ExcludedMeterIds?: readonly string[];
  readonly TieredDiscount?: Record<string, number>;
}

/** Indicates that this is a monetary credit offer. */
export interface MonetaryCredit extends OfferTermInfo {
  readonly Credit?: number;
  readonly ExcludedMeterIds?: readonly string[];
}

/** Indicates a recurring charge is present for this offer. */
export interface RecurringCharge extends OfferTermInfo {
  readonly RecurringCharge?: number;
}

/** Price and metadata information for resources. */
export interface ResourceRateCardInfo {
  readonly Currency?: string;
  readonly IsTaxIncluded?: boolean;
  readonly Locale?: string;
  readonly Meters?: readonly MeterInfo[];
  readonly OfferTerms?: readonly OfferTermInfo[];
}

/** Parameters used in the odata `$filter` query parameter of the rate card. */
export interface RateCardQueryParameters {
  readonly OfferDurableId: string;
  readonly Currency: string;
  readonly Locale: string;
  readonly RegionInfo: string;
}

/** Describes a sample of the usage aggregation. */
export interface UsageSample {
  readonly infoFields?: InfoField;
  readonly instanceData?: string;
  readonly meterCategory?: string;
  readonly meterId?: string;
  readonly meterName?: string;
  readonly meterRegion?: string;
  readonly meterSubCategory?: string;
  readonly quantity?: number;
  readonly subscriptionId?: string;
  readonly unit?: string;
  readonly usageEndTime?: string;
  readonly usageStartTime?: string;
}

/** Describes the usage aggregation. */
export interface UsageAggregation {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: UsageSample;
  readonly type?: string;
}

/** The Get UsageAggregates operation response. */
export interface UsageAggregationListResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageAggregation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
}

/** Parameters of `RateCard_Get`. */
export interface RateCardGetParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Odata filter, e.g. `OfferDurableId eq 'MS-AZR-0003P' and Currency eq 'USD'`. */
  readonly filter: string;
  /** REST Api Version. */
  readonly apiVersion?: string;
}

/** Parameters of `UsageAggregates_List`. */
export interface UsageAggregatesListParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** The start of the time range to retrieve data for (ISO-8601 date-time). */
  readonly reportedStartTime: string;
  /** The end of the time range to retrieve data for (ISO-8601 date-time). */
  readonly reportedEndTime: string;
  /** Instance-level detail (`true`) or server-side aggregation (`false`). */
  readonly showDetails?: boolean;
  /** `Daily` (default) or `Hourly` granularity. */
  readonly aggregationGranularity?: AggregationGranularity;
  /** Continuation token returned by the previous call. */
  readonly continuationToken?: string;
  /** REST Api Version. */
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-06-01-preview";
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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

/** Build the odata `$filter` value expected by the rate card endpoint. */
export function buildRateCardFilter(params: RateCardQueryParameters): string {
  const escape = (value: string): string => value.replace(/'/g, "''");
  return [
    `OfferDurableId eq '${escape(params.OfferDurableId)}'`,
    `Currency eq '${escape(params.Currency)}'`,
    `Locale eq '${escape(params.Locale)}'`,
    `RegionInfo eq '${escape(params.RegionInfo)}'`,
  ].join(" and ");
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly options: RequestOptions;
}

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

/**
 * Typed client for the Azure Commerce Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const rates = await client.rateCardGet({
 *   subscriptionId: "subid",
 *   filter: buildRateCardFilter({
 *     OfferDurableId: "MS-AZR-0003P",
 *     Currency: "USD",
 *     Locale: "en-US",
 *     RegionInfo: "US",
 *   }),
 * });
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

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /**
   * `GET .../providers/Microsoft.Commerce/RateCard` (RateCard_Get) — queries the
   * resource/meter metadata and related prices of a subscription.
   */
  async rateCardGet(
    params: RateCardGetParams,
    options: RequestOptions = {}
  ): Promise<ResourceRateCardInfo> {
    const response = await this.request<ResourceRateCardInfo>("GET", RATE_CARD_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: {
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options,
    });
    return response.data;
  }

  /**
   * `GET .../providers/Microsoft.Commerce/UsageAggregates` (UsageAggregates_List)
   * — queries aggregated Azure subscription consumption data for a date range.
   */
  async usageAggregatesList(
    params: UsageAggregatesListParams,
    options: RequestOptions = {}
  ): Promise<UsageAggregationListResult> {
    const response = await this.request<UsageAggregationListResult>("GET", USAGE_AGGREGATES_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: {
        "api-version": params.apiVersion ?? this.apiVersion,
        reportedStartTime: params.reportedStartTime,
        reportedEndTime: params.reportedEndTime,
        showDetails: params.showDetails,
        aggregationGranularity: params.aggregationGranularity,
        continuationToken: params.continuationToken,
      },
      options,
    });
    return response.data;
  }

  private prepareHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
