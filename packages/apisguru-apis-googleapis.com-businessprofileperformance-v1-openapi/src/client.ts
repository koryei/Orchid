/**
 * Zero-dependency TypeScript SDK for the Business Profile Performance API
 * (`apisguru-apis-googleapis.com-businessprofileperformance-v1-openapi`).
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
    path: "/v1/{location}:fetchMultiDailyMetricsTimeSeries",
    operationId: "businessprofileperformance.locations.fetchMultiDailyMetricsTimeSeries",
  },
  {
    method: "GET",
    path: "/v1/{name}:getDailyMetricsTimeSeries",
    operationId: "businessprofileperformance.locations.getDailyMetricsTimeSeries",
  },
  {
    method: "GET",
    path: "/v1/{parent}/searchkeywords/impressions/monthly",
    operationId: "businessprofileperformance.locations.searchkeywords.impressions.monthly.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Daily metric identifiers accepted by the API. */
export type DailyMetric =
  | "DAILY_METRIC_UNKNOWN"
  | "BUSINESS_IMPRESSIONS_DESKTOP_MAPS"
  | "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH"
  | "BUSINESS_IMPRESSIONS_MOBILE_MAPS"
  | "BUSINESS_IMPRESSIONS_MOBILE_SEARCH"
  | "BUSINESS_CONVERSATIONS"
  | "BUSINESS_DIRECTION_REQUESTS"
  | "CALL_CLICKS"
  | "WEBSITE_CLICKS"
  | "BUSINESS_BOOKINGS"
  | "BUSINESS_FOOD_ORDERS"
  | "BUSINESS_FOOD_MENU_CLICKS";

/** Day-of-week enum used by `dailySubEntityType`. */
export type DayOfWeek =
  | "DAY_OF_WEEK_UNSPECIFIED"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

/** A whole or partial calendar date. */
export interface DatePart {
  day?: number;
  month?: number;
  year?: number;
}

/** Time of day in 24 hour format. */
export interface TimeOfDayPart {
  hours?: number;
  minutes?: number;
  nanos?: number;
  seconds?: number;
}

/** Sub-entity breakdown of a daily metric. */
export interface DailySubEntityType {
  dayOfWeek?: DayOfWeek;
  timeOfDay?: TimeOfDayPart;
}

/** Inclusive date range for daily metrics. */
export interface DailyRange {
  startDate?: DatePart;
  endDate?: DatePart;
}

/** Inclusive month range for keyword impressions. */
export interface MonthlyRange {
  startMonth?: DatePart;
  endMonth?: DatePart;
}

/** Parameters shared by every Google API method. */
export interface CommonParams {
  /** V1 error format ("1" or "2"). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: json, media or proto. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Return the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota-tracking string (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol (raw, multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Parameters for `fetchMultiDailyMetricsTimeSeries`. */
export interface FetchMultiDailyMetricsTimeSeriesParams extends CommonParams {
  /** Required. Location in the form `locations/{location_id}`. */
  location: string;
  /** Required. Metrics to retrieve time series for. */
  dailyMetrics?: readonly DailyMetric[];
  dailyRange?: DailyRange;
}

/** Parameters for `getDailyMetricsTimeSeries`. */
export interface GetDailyMetricsTimeSeriesParams extends CommonParams {
  /** Required. Location in the form `locations/{location_id}`. */
  name: string;
  /** Required. Metric to retrieve the time series for. */
  dailyMetric?: DailyMetric;
  dailyRange?: DailyRange;
  dailySubEntityType?: DailySubEntityType;
}

/** Parameters for `searchkeywords.impressions.monthly.list`. */
export interface ListSearchKeywordImpressionsMonthlyParams extends CommonParams {
  /** Required. Location in the form `locations/{location_id}`. */
  parent: string;
  monthlyRange?: MonthlyRange;
  /** Optional. Maximum number of results (default and max 100). */
  pageSize?: number;
  /** Optional. Token for the next page of results. */
  pageToken?: string;
}

/** A single datapoint: a date-value pair. */
export interface DatedValue {
  date?: DatePart;
  value?: string;
}

/** Represents a timeseries. */
export interface TimeSeries {
  datedValues?: DatedValue[];
}

/** A DailyMetric-DailySubEntityType-TimeSeries tuple. */
export interface DailyMetricTimeSeries {
  dailyMetric?: DailyMetric;
  dailySubEntityType?: DailySubEntityType;
  timeSeries?: TimeSeries;
}

/** List of DailyMetricTimeSeries entries. */
export interface MultiDailyMetricTimeSeries {
  dailyMetricTimeSeries?: DailyMetricTimeSeries[];
}

/** Response of `fetchMultiDailyMetricsTimeSeries`. */
export interface FetchMultiDailyMetricsTimeSeriesResponse {
  multiDailyMetricTimeSeries?: MultiDailyMetricTimeSeries[];
}

/** Response of `getDailyMetricsTimeSeries`. */
export interface GetDailyMetricsTimeSeriesResponse {
  timeSeries?: TimeSeries;
}

/** Actual value with an optional threshold. */
export interface InsightsValue {
  threshold?: string;
  value?: string;
}

/** A search keyword with its impression value. */
export interface SearchKeywordCount {
  insightsValue?: InsightsValue;
  searchKeyword?: string;
}

/** Response of `searchkeywords.impressions.monthly.list`. */
export interface ListSearchKeywordImpressionsMonthlyResponse {
  nextPageToken?: string;
  searchKeywordsCounts?: SearchKeywordCount[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent in the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://businessprofileperformance.googleapis.com";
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

function setQuery(query: Record<string, QueryValue>, key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  query[key] = value;
}

function flattenDate(query: Record<string, QueryValue>, prefix: string, date: DatePart | undefined): void {
  if (!date) {
    return;
  }
  setQuery(query, `${prefix}.day`, date.day);
  setQuery(query, `${prefix}.month`, date.month);
  setQuery(query, `${prefix}.year`, date.year);
}

function flattenCommon(common: CommonParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  setQuery(query, "$.xgafv", common.xgafv);
  setQuery(query, "access_token", common.accessToken);
  setQuery(query, "alt", common.alt);
  setQuery(query, "callback", common.callback);
  setQuery(query, "fields", common.fields);
  setQuery(query, "key", common.key);
  setQuery(query, "oauth_token", common.oauthToken);
  setQuery(query, "prettyPrint", common.prettyPrint);
  setQuery(query, "quotaUser", common.quotaUser);
  setQuery(query, "upload_protocol", common.uploadProtocol);
  setQuery(query, "uploadType", common.uploadType);
  return query;
}

/**
 * Encode a resource-name path parameter while preserving its `/` separators
 * (e.g. `locations/12345`) and rejecting traversal segments.
 */
function pathParam(value: string): string {
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Invalid path parameter segment: ${JSON.stringify(segment)}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Typed client for the Business Profile Performance API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const series = await client.getDailyMetricsTimeSeries({
 *   name: "locations/12345",
 *   dailyMetric: "WEBSITE_CLICKS",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /v1/{location}:fetchMultiDailyMetricsTimeSeries`. */
  async fetchMultiDailyMetricsTimeSeries(
    params: FetchMultiDailyMetricsTimeSeriesParams,
    options: RequestOptions = {}
  ): Promise<FetchMultiDailyMetricsTimeSeriesResponse> {
    const query = flattenCommon(params);
    if (params.dailyMetrics && params.dailyMetrics.length > 0) {
      query.dailyMetrics = params.dailyMetrics.join(",");
    }
    flattenDate(query, "dailyRange.startDate", params.dailyRange?.startDate);
    flattenDate(query, "dailyRange.endDate", params.dailyRange?.endDate);
    return this.request<FetchMultiDailyMetricsTimeSeriesResponse>(
      "GET",
      `/v1/${pathParam(params.location)}:fetchMultiDailyMetricsTimeSeries`,
      query,
      options
    );
  }

  /** `GET /v1/{name}:getDailyMetricsTimeSeries`. */
  async getDailyMetricsTimeSeries(
    params: GetDailyMetricsTimeSeriesParams,
    options: RequestOptions = {}
  ): Promise<GetDailyMetricsTimeSeriesResponse> {
    const query = flattenCommon(params);
    setQuery(query, "dailyMetric", params.dailyMetric);
    flattenDate(query, "dailyRange.startDate", params.dailyRange?.startDate);
    flattenDate(query, "dailyRange.endDate", params.dailyRange?.endDate);
    const subEntity = params.dailySubEntityType;
    if (subEntity) {
      setQuery(query, "dailySubEntityType.dayOfWeek", subEntity.dayOfWeek);
      const timeOfDay = subEntity.timeOfDay;
      if (timeOfDay) {
        setQuery(query, "dailySubEntityType.timeOfDay.hours", timeOfDay.hours);
        setQuery(query, "dailySubEntityType.timeOfDay.minutes", timeOfDay.minutes);
        setQuery(query, "dailySubEntityType.timeOfDay.nanos", timeOfDay.nanos);
        setQuery(query, "dailySubEntityType.timeOfDay.seconds", timeOfDay.seconds);
      }
    }
    return this.request<GetDailyMetricsTimeSeriesResponse>(
      "GET",
      `/v1/${pathParam(params.name)}:getDailyMetricsTimeSeries`,
      query,
      options
    );
  }

  /** `GET /v1/{parent}/searchkeywords/impressions/monthly`. */
  async listSearchKeywordImpressionsMonthly(
    params: ListSearchKeywordImpressionsMonthlyParams,
    options: RequestOptions = {}
  ): Promise<ListSearchKeywordImpressionsMonthlyResponse> {
    const query = flattenCommon(params);
    flattenDate(query, "monthlyRange.startMonth", params.monthlyRange?.startMonth);
    flattenDate(query, "monthlyRange.endMonth", params.monthlyRange?.endMonth);
    setQuery(query, "pageSize", params.pageSize);
    setQuery(query, "pageToken", params.pageToken);
    return this.request<ListSearchKeywordImpressionsMonthlyResponse>(
      "GET",
      `/v1/${pathParam(params.parent)}/searchkeywords/impressions/monthly`,
      query,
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
        const token = this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (this.apiKey && !url.searchParams.has("key")) {
          url.searchParams.set("key", this.apiKey);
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
