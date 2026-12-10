/**
 * Zero-dependency TypeScript SDK for the Google Play Developer Reporting API
 * (`apisguru-apis-googleapis.com-playdeveloperreporting-v1beta1-openapi`).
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
  { method: "GET", path: "/v1beta1/apps:search", operationId: "playdeveloperreporting.apps.search" },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.get",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}:fetchReleaseFilterOptions",
    operationId: "playdeveloperreporting.apps.fetchReleaseFilterOptions",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:query",
    operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.query",
  },
  { method: "GET", path: "/v1beta1/{parent}/anomalies", operationId: "playdeveloperreporting.anomalies.list" },
  {
    method: "GET",
    path: "/v1beta1/{parent}/errorIssues:search",
    operationId: "playdeveloperreporting.vitals.errors.issues.search",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/errorReports:search",
    operationId: "playdeveloperreporting.vitals.errors.reports.search",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Parameters shared by every Google API operation. */
export interface CommonParams {
  [param: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Date/time interval fields accepted by the search operations. */
export interface IntervalParams {
  "interval.startTime.year"?: number;
  "interval.startTime.month"?: number;
  "interval.startTime.day"?: number;
  "interval.startTime.hours"?: number;
  "interval.startTime.minutes"?: number;
  "interval.startTime.seconds"?: number;
  "interval.startTime.nanos"?: number;
  "interval.startTime.timeZone.id"?: string;
  "interval.startTime.timeZone.version"?: string;
  "interval.startTime.utcOffset"?: string;
  "interval.endTime.year"?: number;
  "interval.endTime.month"?: number;
  "interval.endTime.day"?: number;
  "interval.endTime.hours"?: number;
  "interval.endTime.minutes"?: number;
  "interval.endTime.seconds"?: number;
  "interval.endTime.nanos"?: number;
  "interval.endTime.timeZone.id"?: string;
  "interval.endTime.timeZone.version"?: string;
  "interval.endTime.utcOffset"?: string;
}

/** Query parameters of `GET /v1beta1/apps:search`. */
export interface SearchAppsParams extends CommonParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `GET /v1beta1/{parent}/anomalies`. */
export interface ListAnomaliesParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `GET /v1beta1/{parent}/errorIssues:search`. */
export interface SearchErrorIssuesParams extends CommonParams, IntervalParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `GET /v1beta1/{parent}/errorReports:search`. */
export interface SearchErrorReportsParams extends CommonParams, IntervalParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Aggregation period of a metric timeline. */
export type AggregationPeriod = "AGGREGATION_PERIOD_UNSPECIFIED" | "HOURLY" | "DAILY" | "FULL_RANGE";

/** User cohort selected for a metrics query. */
export type UserCohort = "USER_COHORT_UNSPECIFIED" | "OS_PUBLIC" | "OS_BETA" | "APP_TESTERS";

/** IANA time zone. */
export interface TimeZone {
  id?: string;
  version?: string;
}

/** Civil date-time used by timeline specifications. */
export interface DateTimeSpec {
  year?: number;
  month?: number;
  day?: number;
  hours?: number;
  minutes?: number;
  seconds?: number;
  nanos?: number;
  utcOffset?: string;
  timeZone?: TimeZone;
}

/** Timeline aggregation parameters of a metrics query. */
export interface TimelineSpec {
  aggregationPeriod?: AggregationPeriod;
  startTime?: DateTimeSpec;
  endTime?: DateTimeSpec;
}

/** Request body of `POST /v1beta1/{name}:query`. */
export interface QueryMetricSetRequest {
  dimensions?: string[];
  metrics?: string[];
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  timelineSpec?: TimelineSpec;
  userCohort?: UserCohort;
}

/** An app accessible to the caller. */
export interface App extends JsonObject {
  name?: string;
  displayName?: string;
  packageName?: string;
}

/** Response of `GET /v1beta1/apps:search`. */
export interface SearchAccessibleAppsResponse extends JsonObject {
  apps?: App[];
  nextPageToken?: string;
}

/** Metric set singleton resource. */
export interface MetricSet extends JsonObject {
  name?: string;
  freshnessInfo?: JsonObject;
}

/** Release filtering options of an app. */
export interface ReleaseFilterOptions extends JsonObject {
  tracks?: JsonObject[];
}

/** One row of dimensions and metrics. */
export interface MetricsRow extends JsonObject {
  aggregationPeriod?: AggregationPeriod;
  dimensions?: JsonObject[];
  metrics?: JsonObject[];
  startTime?: DateTimeSpec;
}

/** Response of `POST /v1beta1/{name}:query`. */
export interface QueryMetricSetResponse extends JsonObject {
  rows?: MetricsRow[];
  nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/anomalies`. */
export interface ListAnomaliesResponse extends JsonObject {
  anomalies?: JsonObject[];
  nextPageToken?: string;
}

/** A grouped error issue. */
export interface ErrorIssue extends JsonObject {
  name?: string;
  cause?: string;
  location?: string;
  type?: "ERROR_TYPE_UNSPECIFIED" | "APPLICATION_NOT_RESPONDING" | "CRASH";
}

/** Response of `GET /v1beta1/{parent}/errorIssues:search`. */
export interface SearchErrorIssuesResponse extends JsonObject {
  errorIssues?: ErrorIssue[];
  nextPageToken?: string;
}

/** A deduplicated error report. */
export interface ErrorReport extends JsonObject {
  name?: string;
  issue?: string;
  eventTime?: string;
  reportText?: string;
}

/** Response of `GET /v1beta1/{parent}/errorReports:search`. */
export interface SearchErrorReportsResponse extends JsonObject {
  errorReports?: ErrorReport[];
  nextPageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as an `Authorization: Bearer` header. */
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

const DEFAULT_BASE_URL = "https://playdeveloperreporting.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a resource name for a URL path while keeping its segment separators.
 * Rejects traversal and control characters.
 */
export function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path value");
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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
 * Typed client for the Google Play Developer Reporting API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const apps = await client.searchApps({ pageSize: 10 });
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta1/apps:search` - searches apps accessible by the user. */
  async searchApps(
    params: SearchAppsParams = {},
    options: RequestOptions = {}
  ): Promise<SearchAccessibleAppsResponse> {
    return this.request<SearchAccessibleAppsResponse>(
      "GET",
      "/v1beta1/apps:search",
      {},
      params,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}` - describes the properties of a metric set. */
  async getMetricSet(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<MetricSet> {
    return this.request<MetricSet>("GET", "/v1beta1/{name}", { name }, params, undefined, options);
  }

  /** `GET /v1beta1/{name}:fetchReleaseFilterOptions` - describes release filtering options. */
  async fetchReleaseFilterOptions(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ReleaseFilterOptions> {
    return this.request<ReleaseFilterOptions>(
      "GET",
      "/v1beta1/{name}:fetchReleaseFilterOptions",
      { name },
      params,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{name}:query` - queries the metrics in a metric set. */
  async queryMetricSet(
    name: string,
    body: QueryMetricSetRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<QueryMetricSetResponse> {
    return this.request<QueryMetricSetResponse>(
      "POST",
      "/v1beta1/{name}:query",
      { name },
      params,
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/anomalies` - lists anomalies in any of the datasets. */
  async listAnomalies(
    parent: string,
    params: ListAnomaliesParams = {},
    options: RequestOptions = {}
  ): Promise<ListAnomaliesResponse> {
    return this.request<ListAnomaliesResponse>(
      "GET",
      "/v1beta1/{parent}/anomalies",
      { parent },
      params,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/errorIssues:search` - searches grouped error issues. */
  async searchErrorIssues(
    parent: string,
    params: SearchErrorIssuesParams = {},
    options: RequestOptions = {}
  ): Promise<SearchErrorIssuesResponse> {
    return this.request<SearchErrorIssuesResponse>(
      "GET",
      "/v1beta1/{parent}/errorIssues:search",
      { parent },
      params,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/errorReports:search` - searches error reports of an app. */
  async searchErrorReports(
    parent: string,
    params: SearchErrorReportsParams = {},
    options: RequestOptions = {}
  ): Promise<SearchErrorReportsResponse> {
    return this.request<SearchErrorReportsResponse>(
      "GET",
      "/v1beta1/{parent}/errorReports:search",
      { parent },
      params,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    params: CommonParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        query[key] = value;
      }
    }
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
