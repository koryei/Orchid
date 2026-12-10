/**
 * Zero-dependency TypeScript SDK for the Chrome UX Report API
 * (`apisguru-apis-googleapis.com-chromeuxreport-v1-openapi`, v1).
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
    method: "POST",
    path: "/v1/records:queryRecord",
    operationId: "chromeuxreport.records.queryRecord",
  },
  {
    method: "POST",
    path: "/v1/records:queryHistoryRecord",
    operationId: "chromeuxreport.records.queryHistoryRecord",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A whole or partial calendar date (`google.type.Date`). */
export interface CrUXDate {
  readonly year?: number;
  readonly month?: number;
  readonly day?: number;
}

/** The collection period is a date range which includes the `first` and `last` day. */
export interface CollectionPeriod {
  readonly firstDate?: CrUXDate;
  readonly lastDate?: CrUXDate;
}

/** A bin is a discrete portion of data spanning from start to end. */
export interface Bin {
  readonly start?: unknown;
  readonly end?: unknown;
  readonly density?: number;
}

/** Common percentiles of a metric. */
export interface Percentiles {
  readonly p75?: unknown;
}

/** A set of user experience data for a single web performance metric. */
export interface Metric {
  readonly histogram?: readonly Bin[];
  readonly percentiles?: Percentiles;
  readonly fractions?: Readonly<Record<string, number>>;
}

/** Timeseries variant of {@link Bin}. */
export interface TimeseriesBin {
  readonly start?: unknown;
  readonly end?: unknown;
  readonly densities?: readonly number[];
}

/** Timeseries variant of {@link Percentiles}. */
export interface TimeseriesPercentiles {
  readonly p75s?: readonly unknown[];
}

/** For enum metrics, provides fraction timeseries which add up to ~1.0. */
export interface FractionTimeseries {
  readonly fractions?: readonly number[];
}

/** A timeseries of Chrome UX Report data for a single metric. */
export interface MetricTimeseries {
  readonly histogramTimeseries?: readonly TimeseriesBin[];
  readonly percentilesTimeseries?: TimeseriesPercentiles;
  readonly fractionTimeseries?: Readonly<Record<string, FractionTimeseries>>;
}

/** Form factor of the device class used to access the site. */
export type FormFactor = "ALL_FORM_FACTORS" | "PHONE" | "DESKTOP" | "TABLET";

/** Key defining every dimension that identifies a record as unique. */
export interface Key {
  readonly origin?: string;
  readonly url?: string;
  readonly formFactor?: FormFactor;
  readonly effectiveConnectionType?: string;
}

/** A single Chrome UX report data record. */
export interface Record_ {
  readonly key?: Key;
  readonly metrics?: Readonly<Record<string, Metric>>;
  readonly collectionPeriod?: CollectionPeriod;
}

/** Key for a history record lookup. */
export interface HistoryKey {
  readonly origin?: string;
  readonly url?: string;
  readonly formFactor?: FormFactor;
}

/** A timeseries of Chrome UX Report data for a single url pattern. */
export interface HistoryRecord {
  readonly key?: HistoryKey;
  readonly metrics?: Readonly<Record<string, MetricTimeseries>>;
  readonly collectionPeriods?: readonly CollectionPeriod[];
}

/** Normalization actions taken on a request url. */
export interface UrlNormalization {
  readonly originalUrl?: string;
  readonly normalizedUrl?: string;
}

/** Request payload for `POST /v1/records:queryRecord`. */
export interface QueryRequest {
  readonly origin?: string;
  readonly url?: string;
  readonly formFactor?: FormFactor;
  readonly effectiveConnectionType?: string;
  readonly metrics?: readonly string[];
}

/** Response payload of `POST /v1/records:queryRecord`. */
export interface QueryResponse {
  readonly record?: Record_;
  readonly urlNormalizationDetails?: UrlNormalization;
}

/** Request payload for `POST /v1/records:queryHistoryRecord`. */
export interface QueryHistoryRequest {
  readonly origin?: string;
  readonly url?: string;
  readonly formFactor?: FormFactor;
  readonly metrics?: readonly string[];
}

/** Response payload of `POST /v1/records:queryHistoryRecord`. */
export interface QueryHistoryResponse {
  readonly record?: HistoryRecord;
  readonly urlNormalizationDetails?: UrlNormalization;
}

/** The documented common Google API query parameters. */
export interface CommonQueryParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side quota accounting. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`uploadType`). */
  uploadType?: string;
}

/** Constructor options for {@link ChromeUxReportClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://chromeuxreport.googleapis.com`. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter when set. */
  apiKey?: string;
  /** Bearer token sent in the `Authorization` header when set. */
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

const DEFAULT_BASE_URL = "https://chromeuxreport.googleapis.com";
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

function commonQuery(params: CommonQueryParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (!params) {
    if (apiKey !== undefined) {
      query.key = apiKey;
    }
    return query;
  }
  query["$.xgafv"] = params.xgafv;
  query.access_token = params.accessToken;
  query.alt = params.alt;
  query.callback = params.callback;
  query.fields = params.fields;
  query.key = params.key ?? apiKey;
  query.oauth_token = params.oauthToken;
  query.prettyPrint = params.prettyPrint;
  query.quotaUser = params.quotaUser;
  query.upload_protocol = params.uploadProtocol;
  query.uploadType = params.uploadType;
  return query;
}

/**
 * Typed client for the Chrome UX Report API.
 *
 * @example
 * const client = new ChromeUxReportClient({ apiKey: process.env.CRUX_KEY });
 * const res = await client.queryRecord({ origin: "https://example.com" });
 */
export class ChromeUxReportClient {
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

  /** `POST /v1/records:queryRecord` — query a single record for a given site. */
  async queryRecord(
    request: QueryRequest = {},
    params?: CommonQueryParams,
    options: RequestOptions = {}
  ): Promise<QueryResponse> {
    return this.request<QueryResponse>(
      "POST",
      "/v1/records:queryRecord",
      request,
      commonQuery(params, this.apiKey),
      options
    );
  }

  /** `POST /v1/records:queryHistoryRecord` — query a timeseries history record. */
  async queryHistoryRecord(
    request: QueryHistoryRequest = {},
    params?: CommonQueryParams,
    options: RequestOptions = {}
  ): Promise<QueryHistoryResponse> {
    return this.request<QueryHistoryResponse>(
      "POST",
      "/v1/records:queryHistoryRecord",
      request,
      commonQuery(params, this.apiKey),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = JSON.stringify(body ?? {});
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
        headers.set("Content-Type", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Convenience factory mirroring `new ChromeUxReportClient(options)`. */
export function createClient(options: ClientOptions = {}): ChromeUxReportClient {
  return new ChromeUxReportClient(options);
}
