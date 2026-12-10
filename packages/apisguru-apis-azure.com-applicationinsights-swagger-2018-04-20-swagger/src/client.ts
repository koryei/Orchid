/**
 * Zero-dependency TypeScript SDK for the Application Insights Data Plane API
 * (`apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const APP_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${APP_PATH}/events/$metadata`,
    operationId: "Events_GetOdataMetadata",
  },
  {
    method: "GET",
    path: `${APP_PATH}/events/{eventType}`,
    operationId: "Events_GetByType",
  },
  {
    method: "GET",
    path: `${APP_PATH}/events/{eventType}/{eventId}`,
    operationId: "Events_Get",
  },
  {
    method: "GET",
    path: `${APP_PATH}/metrics/metadata`,
    operationId: "Metrics_GetMetadata",
  },
  {
    method: "GET",
    path: `${APP_PATH}/metrics/{metricId}`,
    operationId: "Metrics_Get",
  },
  {
    method: "GET",
    path: `${APP_PATH}/query`,
    operationId: "Query_Get",
  },
  {
    method: "POST",
    path: `${APP_PATH}/query`,
    operationId: "Query_Execute",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Standard Application Insights event type selector. */
export type EventType =
  | "$all"
  | "traces"
  | "customEvents"
  | "pageViews"
  | "browserTimings"
  | "requests"
  | "dependencies"
  | "exceptions"
  | "availabilityResults"
  | "performanceCounters"
  | "customMetrics";

/** A column in a query result table. */
export interface Column {
  readonly name?: string;
  readonly type?: string;
}

/** One table of a query response. */
export interface Table {
  readonly name: string;
  readonly columns: readonly Column[];
  readonly rows: readonly (readonly string[])[];
}

/** Contains the tables, columns and rows resulting from a query. */
export interface QueryResults {
  readonly tables: readonly Table[];
}

/** The Analytics query payload accepted by `POST /query`. */
export interface QueryBody {
  readonly query: string;
  readonly timespan?: string;
  readonly applications?: readonly string[];
}

/** Error details for a failed request. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly value?: string;
  readonly resources?: readonly string[];
}

/** The code and message for an error. */
export interface ErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly ErrorDetail[];
  readonly innererror?: ErrorInfo;
}

/** Contains details when the response code indicates an error. */
export interface ErrorResponse {
  readonly error: ErrorInfo;
}

/** AI related application info for an event result. */
export interface EventsAiInfo {
  readonly appId?: string;
  readonly appName?: string;
  readonly iKey?: string;
  readonly sdkVersion?: string;
}

/** Client info for an event result. */
export interface EventsClientInfo {
  readonly browser?: string;
  readonly city?: string;
  readonly countryOrRegion?: string;
  readonly ip?: string;
  readonly model?: string;
  readonly os?: string;
  readonly stateOrProvince?: string;
  readonly type?: string;
}

/** One event row returned by the events endpoints. */
export interface EventsResultData {
  readonly id?: string;
  readonly timestamp?: string;
  readonly type?: string;
  readonly count?: number;
  readonly ai?: EventsAiInfo;
  readonly client?: EventsClientInfo;
  readonly customDimensions?: Record<string, unknown>;
  readonly customMeasurements?: Record<string, unknown>;
  readonly operation?: {
    readonly id?: string;
    readonly name?: string;
    readonly parentId?: string;
    readonly syntheticSource?: string;
  };
  readonly session?: { readonly id?: string };
  readonly user?: {
    readonly id?: string;
    readonly authenticatedId?: string;
    readonly accountId?: string;
  };
  readonly application?: { readonly version?: string };
  readonly cloud?: { readonly roleName?: string; readonly roleInstance?: string };
  readonly trace?: { readonly message?: string; readonly severityLevel?: number };
  readonly request?: {
    readonly id?: string;
    readonly source?: string;
    readonly name?: string;
    readonly url?: string;
    readonly success?: string;
    readonly resultCode?: string;
    readonly duration?: number;
    readonly performanceBucket?: string;
  };
  readonly exception?: {
    readonly problemId?: string;
    readonly type?: string;
    readonly message?: string;
    readonly assembly?: string;
    readonly method?: string;
    readonly severityLevel?: number;
  };
  readonly dependency?: {
    readonly id?: string;
    readonly target?: string;
    readonly type?: string;
    readonly name?: string;
    readonly data?: string;
    readonly success?: string;
    readonly resultCode?: string;
    readonly duration?: number;
    readonly performanceBucket?: string;
  };
  readonly customEvent?: { readonly name?: string };
  readonly pageView?: {
    readonly name?: string;
    readonly url?: string;
    readonly duration?: string;
    readonly performanceBucket?: string;
  };
}

/** An events query result. */
export interface EventsResults {
  readonly "@odata.context"?: string;
  readonly "@ai.messages"?: readonly ErrorInfo[];
  readonly value?: readonly EventsResultData[];
}

/** Segmented metric data. */
export interface MetricsSegmentInfo {
  readonly start?: string;
  readonly end?: string;
  readonly segments?: readonly MetricsSegmentInfo[];
}

/** A metric result data payload. */
export interface MetricsResultInfo {
  readonly start?: string;
  readonly end?: string;
  readonly interval?: string;
  readonly segments?: readonly MetricsSegmentInfo[];
}

/** A metric result. */
export interface MetricsResult {
  readonly value?: MetricsResultInfo;
}

/** Query parameters shared by the events endpoints. */
export interface EventQueryParams {
  readonly timespan?: string;
  readonly filter?: string;
  readonly search?: string;
  readonly orderby?: string;
  readonly select?: string;
  readonly skip?: number;
  readonly top?: number;
  readonly format?: string;
  readonly count?: boolean;
  readonly apply?: string;
}

/** Query parameters for `GET /metrics/{metricId}`. */
export interface MetricQueryParams {
  readonly timespan?: string;
  readonly interval?: string;
  readonly aggregation?: readonly string[] | string;
  readonly segment?: readonly string[] | string;
  readonly top?: number;
  readonly orderby?: string;
  readonly filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `apiVersion` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one Application Insights application. */
export interface AppParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly applicationName: string;
}

/** Parameters identifying one event type of an application. */
export interface EventTypeParams extends AppParams {
  readonly eventType: string;
}

/** Parameters identifying one single event. */
export interface EventParams extends EventTypeParams {
  readonly eventId: string;
}

/** Parameters identifying one metric of an application. */
export interface MetricParams extends AppParams {
  readonly metricId: string;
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
const DEFAULT_API_VERSION = "2018-04-20";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function checkHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }
      url.searchParams.set(key, value.map(String).join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Application Insights Data Plane API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const events = await client.getEventsByType({ ...app, eventType: "traces" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET .../events/$metadata` — OData EDMX metadata describing the event data model. */
  async getEventMetadata(params: AppParams, options: RequestOptions = {}): Promise<string> {
    return this.send<string>("GET", `${APP_PATH}/events/$metadata`, appPath(params), {}, undefined, options, true);
  }

  /** `GET .../events/{eventType}` — execute an OData query for events. */
  async getEventsByType(
    params: EventTypeParams,
    query: EventQueryParams = {},
    options: RequestOptions = {}
  ): Promise<EventsResults> {
    return this.send<EventsResults>(
      "GET",
      `${APP_PATH}/events/{eventType}`,
      { ...appPath(params), eventType: params.eventType },
      eventQuery(query),
      undefined,
      options,
      false
    );
  }

  /** `GET .../events/{eventType}/{eventId}` — data for a single event. */
  async getEvent(
    params: EventParams,
    query: Pick<EventQueryParams, "timespan"> = {},
    options: RequestOptions = {}
  ): Promise<EventsResults> {
    return this.send<EventsResults>(
      "GET",
      `${APP_PATH}/events/{eventType}/{eventId}`,
      { ...appPath(params), eventType: params.eventType, eventId: params.eventId },
      { timespan: query.timespan },
      undefined,
      options,
      false
    );
  }

  /** `GET .../metrics/metadata` — metadata describing the available metrics. */
  async getMetricMetadata(params: AppParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.send<Record<string, unknown>>(
      "GET",
      `${APP_PATH}/metrics/metadata`,
      appPath(params),
      {},
      undefined,
      options,
      false
    );
  }

  /** `GET .../metrics/{metricId}` — metric values for a single metric. */
  async getMetric(
    params: MetricParams,
    query: MetricQueryParams = {},
    options: RequestOptions = {}
  ): Promise<MetricsResult> {
    return this.send<MetricsResult>(
      "GET",
      `${APP_PATH}/metrics/{metricId}`,
      { ...appPath(params), metricId: params.metricId },
      {
        timespan: query.timespan,
        interval: query.interval,
        aggregation: query.aggregation,
        segment: query.segment,
        top: query.top,
        orderby: query.orderby,
        filter: query.filter,
      },
      undefined,
      options,
      false
    );
  }

  /** `GET .../query` — execute an Analytics query passed as a query parameter. */
  async query(
    params: AppParams & { readonly query: string; readonly timespan?: string },
    options: RequestOptions = {}
  ): Promise<QueryResults> {
    return this.send<QueryResults>(
      "GET",
      `${APP_PATH}/query`,
      appPath(params),
      { query: params.query, timespan: params.timespan },
      undefined,
      options,
      false
    );
  }

  /** `POST .../query` — execute an Analytics query passed in the request body. */
  async queryPost(params: AppParams, body: QueryBody, options: RequestOptions = {}): Promise<QueryResults> {
    return this.send<QueryResults>("POST", `${APP_PATH}/query`, appPath(params), {}, body, options, false);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    asText: boolean
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
          headers.set(key, checkHeaderValue(value));
        }
        headers.set("Accept", asText ? "application/xml, application/json" : "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", checkHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          if (asText) {
            return text as T;
          }
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }

        const errorBody = parseErrorBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, errorBody);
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

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function appPath(params: AppParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    applicationName: params.applicationName,
  };
}

function eventQuery(query: EventQueryParams): Record<string, QueryValue> {
  return {
    timespan: query.timespan,
    "$filter": query.filter,
    "$search": query.search,
    "$orderby": query.orderby,
    "$select": query.select,
    "$skip": query.skip,
    "$top": query.top,
    "$format": query.format,
    "$count": query.count,
    "$apply": query.apply,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
