/**
 * Zero-dependency TypeScript SDK for the Google Analytics Reporting API v4
 * (`apisguru-apis-googleapis.com-analyticsreporting-v4-openapi`).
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
  { method: "POST", path: "/v4/reports:batchGet", operationId: "analyticsreporting.reports.batchGet" },
  { method: "POST", path: "/v4/userActivity:search", operationId: "analyticsreporting.userActivity.search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shared Google discovery query parameters accepted by every operation. */
export interface GoogleQueryParams {
  /** `$.xgafv` — V1 error format. */
  dollarXgafv?: "1" | "2";
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: "json" | "media" | "proto";
  /** `callback` — JSONP callback name. */
  callback?: string;
  /** `fields` — selector for a partial response. */
  fields?: string;
  /** `key` — API key identifying the project. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — return indented JSON. */
  prettyPrint?: boolean;
  /** `quotaUser` — arbitrary quota bucket identifier (max 40 chars). */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol, e.g. `raw` or `multipart`. */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol, e.g. `media`. */
  uploadType?: string;
}

/** A contiguous set of days, `YYYY-MM-DD` inclusive. */
export interface DateRange {
  startDate?: string;
  endDate?: string;
}

/** A dimension requested in a report. */
export interface Dimension {
  name?: string;
  histogramBuckets?: readonly string[];
}

/** A metric expression requested in a report. */
export interface Metric {
  expression?: string;
  alias?: string;
  formattingType?: "METRIC_TYPE_UNSPECIFIED" | "INTEGER" | "FLOAT" | "CURRENCY" | "PERCENT" | "TIME";
}

/** One report request inside a `batchGet` call. */
export interface ReportRequest {
  viewId?: string;
  dateRanges?: readonly DateRange[];
  dimensions?: readonly Dimension[];
  metrics?: readonly Metric[];
  pageSize?: number;
  pageToken?: string;
  samplingLevel?: "SAMPLING_UNSPECIFIED" | "DEFAULT" | "SMALL" | "LARGE";
  includeEmptyRows?: boolean;
  hideTotals?: boolean;
  hideValueRanges?: boolean;
  filtersExpression?: string;
  [key: string]: unknown;
}

/** Body of `POST /v4/reports:batchGet`. */
export interface GetReportsRequest {
  reportRequests?: readonly ReportRequest[];
  useResourceQuotas?: boolean;
}

/** One metric value list for a date range / dimension combination. */
export interface DateRangeValues {
  values?: readonly string[];
}

/** A row in the report. */
export interface ReportRow {
  dimensions?: readonly string[];
  metrics?: readonly DateRangeValues[];
}

/** The data part of a report. */
export interface ReportData {
  rows?: readonly ReportRow[];
  totals?: readonly DateRangeValues[];
  rowCount?: number;
  isDataGolden?: boolean;
  emptyReason?: string;
}

/** The data response corresponding to one request. */
export interface Report {
  columnHeader?: { dimensions?: readonly string[] };
  data?: ReportData;
  nextPageToken?: string;
}

/** Response of `POST /v4/reports:batchGet`. */
export interface GetReportsResponse {
  reports?: readonly Report[];
  queryCost?: number;
  resourceQuotasRemaining?: {
    dailyQuotaTokensRemaining?: number;
    hourlyQuotaTokensRemaining?: number;
  };
}

/** Identifies the user whose activity is queried. */
export interface User {
  type?: "USER_ID_TYPE_UNSPECIFIED" | "USER_ID" | "CLIENT_ID";
  userId?: string;
}

/** Body of `POST /v4/userActivity:search`. */
export interface SearchUserActivityRequest {
  viewId?: string;
  user?: User;
  dateRange?: DateRange;
  pageSize?: number;
  pageToken?: string;
  activityTypes?: readonly (
    | "ACTIVITY_TYPE_UNSPECIFIED"
    | "PAGEVIEW"
    | "SCREENVIEW"
    | "GOAL"
    | "ECOMMERCE"
    | "EVENT"
  )[];
}

/** A single activity performed by a user. */
export interface Activity {
  activityTime?: string;
  activityType?: string;
  hostname?: string;
  pageview?: { pagePath?: string; pageTitle?: string };
  [key: string]: unknown;
}

/** A user session grouping activities. */
export interface UserActivitySession {
  sessionId?: string;
  sessionDate?: string;
  platform?: string;
  deviceCategory?: string;
  dataSource?: string;
  activities?: readonly Activity[];
}

/** Response of `POST /v4/userActivity:search`. */
export interface SearchUserActivityResponse {
  sessions?: readonly UserActivitySession[];
  totalRows?: number;
  sampleRate?: number;
  nextPageToken?: string;
}

/** Constructor options for {@link AnalyticsReportingClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://analyticsreporting.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Map the typed Google query parameters onto their wire names. */
export function toQueryRecord(params: GoogleQueryParams = {}): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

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

/**
 * Typed client for the Google Analytics Reporting API v4.
 *
 * @example
 * const client = new AnalyticsReportingClient();
 * const reports = await client.batchGetReports({ reportRequests: [{ viewId: "1" }] });
 */
export class AnalyticsReportingClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `POST /v4/reports:batchGet` — returns the Analytics report data. */
  async batchGetReports(
    body: GetReportsRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<GetReportsResponse> {
    return this.request<GetReportsResponse>(
      "POST",
      "/v4/reports:batchGet",
      toQueryRecord(params),
      body,
      options
    );
  }

  /** `POST /v4/userActivity:search` — returns user activity data. */
  async searchUserActivity(
    body: SearchUserActivityRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<SearchUserActivityResponse> {
    return this.request<SearchUserActivityResponse>(
      "POST",
      "/v4/userActivity:search",
      toQueryRecord(params),
      body,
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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

/** Convenience factory mirroring `new AnalyticsReportingClient(options)`. */
export function createClient(options: ClientOptions = {}): AnalyticsReportingClient {
  return new AnalyticsReportingClient(options);
}
