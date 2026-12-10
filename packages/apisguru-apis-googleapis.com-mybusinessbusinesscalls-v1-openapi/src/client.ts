/**
 * Zero-dependency TypeScript SDK for the My Business Business Calls API
 * (`apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi`).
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
    path: "/v1/{name}",
    operationId: "mybusinessbusinesscalls.locations.getBusinesscallssettings",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "mybusinessbusinesscalls.locations.updateBusinesscallssettings",
  },
  {
    method: "GET",
    path: "/v1/{parent}/businesscallsinsights",
    operationId: "mybusinessbusinesscalls.locations.businesscallsinsights.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON value returned by the API. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Query values accepted by Google-style APIs. */
export type QueryValue = string | number | boolean | undefined;

/** Shared Google API request parameters (`alt`, `fields`, `key`, ...). */
export interface GoogleApiParams {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

/** Per-call options shared by every operation. */
export interface CallOptions extends GoogleApiParams {
  readonly signal?: AbortSignal;
}

/** `BusinessCallsSettings.callsState` values. */
export type CallsState = "CALLS_STATE_UNSPECIFIED" | "ENABLED" | "DISABLED";

/** Metric types returned by the insights endpoint. */
export type MetricType = "METRIC_TYPE_UNSPECIFIED" | "AGGREGATE_COUNT";

/** Day-of-week enum used by `WeekDayMetrics`. */
export type DayOfWeek =
  | "DAY_OF_WEEK_UNSPECIFIED"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

/** Represents a whole or partial calendar date. */
export interface Date_ {
  readonly year?: number;
  readonly month?: number;
  readonly day?: number;
}

/** Metrics for an hour of the day. */
export interface HourlyMetrics {
  readonly hour?: number;
  readonly missedCallsCount?: number;
}

/** Metrics for a week day. */
export interface WeekDayMetrics {
  readonly day?: DayOfWeek;
  readonly missedCallsCount?: number;
}

/** Metrics aggregated over the input time range. */
export interface AggregateMetrics {
  readonly answeredCallsCount?: number;
  readonly endDate?: Date_;
  readonly hourlyMetrics?: readonly HourlyMetrics[];
  readonly missedCallsCount?: number;
  readonly startDate?: Date_;
  readonly weekdayMetrics?: readonly WeekDayMetrics[];
}

/** Insights for calls made to a location. */
export interface BusinessCallsInsights {
  readonly aggregateMetrics?: AggregateMetrics;
  readonly metricType?: MetricType;
  readonly name?: string;
}

/** Business calls settings for a location. */
export interface BusinessCallsSettings {
  readonly callsState?: CallsState;
  readonly consentTime?: string;
  readonly name?: string;
}

/** Response message for `ListBusinessCallsInsights`. */
export interface ListBusinessCallsInsightsResponse {
  readonly businessCallsInsights?: readonly BusinessCallsInsights[];
  readonly nextPageToken?: string;
}

/** Parameters for `GET /v1/{name}`. */
export interface GetBusinessCallsSettingsParams extends CallOptions {
  /** Required. `locations/{location_id}/businesscallssettings`. */
  readonly name: string;
}

/** Parameters for `PATCH /v1/{name}`. */
export interface UpdateBusinessCallsSettingsParams extends CallOptions {
  /** Required. `locations/{location}/businesscallssettings`. */
  readonly name: string;
  /** Required. The list of fields to update. */
  readonly updateMask?: string;
  /** Request body. */
  readonly body?: BusinessCallsSettings;
}

/** Parameters for `GET /v1/{parent}/businesscallsinsights`. */
export interface ListBusinessCallsInsightsParams extends CallOptions {
  /** Required. `locations/{location_id}`. */
  readonly parent: string;
  /** Optional. Filter expression constraining the returned insights. */
  readonly filter?: string;
  /** Optional. Maximum number of insights to return. */
  readonly pageSize?: number;
  /** Optional. Page token received from a previous list call. */
  readonly pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://mybusinessbusinesscalls.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Google API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  readonly body: JsonValue | undefined;

  constructor(message: string, status: number, body: JsonValue | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://mybusinessbusinesscalls.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Expand `{placeholder}` path segments, rejecting empty or traversal values. */
export function expandPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const raw = values[key];
    if (raw === undefined || raw.trim() === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const value = raw.trim();
    if (/[\r\n]/.test(value) || value.includes("..")) {
      throw new Error(`Invalid path parameter ${key}: ${value}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

function appendQuery(url: URL, params: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    url.searchParams.set(key, String(value));
  }
}

function googleParams(options: GoogleApiParams): Record<string, QueryValue> {
  return {
    "$.xgafv": options["$.xgafv"],
    access_token: options.access_token,
    alt: options.alt,
    callback: options.callback,
    fields: options.fields,
    key: options.key,
    oauth_token: options.oauth_token,
    prettyPrint: options.prettyPrint,
    quotaUser: options.quotaUser,
    upload_protocol: options.upload_protocol,
    uploadType: options.uploadType,
  };
}

/**
 * Typed client for the My Business Business Calls API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const settings = await client.getBusinessCallsSettings({
 *   name: "locations/123/businesscallssettings",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build the absolute request URL for a path template and query parameters. */
  buildUrl(
    path: string,
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    appendQuery(url, query);
    if (this.apiKey !== undefined) {
      url.searchParams.set("key", sanitizeHeaderValue(this.apiKey));
    }
    return url;
  }

  /**
   * `GET /v1/{name}` — returns the Business calls settings resource for a location.
   */
  async getBusinessCallsSettings(
    params: GetBusinessCallsSettingsParams
  ): Promise<BusinessCallsSettings> {
    const path = expandPath("/v1/{name}", { name: params.name });
    return this.request<BusinessCallsSettings>("GET", path, googleParams(params), undefined, params.signal);
  }

  /**
   * `PATCH /v1/{name}` — updates the Business call settings for a location.
   */
  async updateBusinessCallsSettings(
    params: UpdateBusinessCallsSettingsParams
  ): Promise<BusinessCallsSettings> {
    const path = expandPath("/v1/{name}", { name: params.name });
    const query = { ...googleParams(params), updateMask: params.updateMask };
    return this.request<BusinessCallsSettings>("PATCH", path, query, params.body, params.signal);
  }

  /**
   * `GET /v1/{parent}/businesscallsinsights` — returns insights for Business calls.
   */
  async listBusinessCallsInsights(
    params: ListBusinessCallsInsightsParams
  ): Promise<ListBusinessCallsInsightsResponse> {
    const path = expandPath("/v1/{parent}/businesscallsinsights", { parent: params.parent });
    const query = {
      ...googleParams(params),
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListBusinessCallsInsightsResponse>("GET", path, query, undefined, params.signal);
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = this.buildHeaders(body !== undefined);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return parseBody(text) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (timedOut) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${url.pathname}`);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
