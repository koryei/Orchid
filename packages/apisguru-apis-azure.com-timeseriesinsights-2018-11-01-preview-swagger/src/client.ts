/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights data plane
 * (`apisguru-apis-azure.com-timeseriesinsights-2018-11-01-preview-swagger`).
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
  { method: "GET", path: "/availability", operationId: "Query_GetAvailability" },
  { method: "POST", path: "/eventSchema", operationId: "Query_GetEventSchema" },
  { method: "GET", path: "/timeseries/hierarchies", operationId: "TimeSeriesHierarchies_Get" },
  {
    method: "POST",
    path: "/timeseries/hierarchies/$batch",
    operationId: "TimeSeriesHierarchies_ExecuteBatch",
  },
  { method: "GET", path: "/timeseries/instances", operationId: "TimeSeriesInstances_Get" },
  {
    method: "POST",
    path: "/timeseries/instances/$batch",
    operationId: "TimeSeriesInstances_ExecuteBatch",
  },
  { method: "POST", path: "/timeseries/instances/search", operationId: "TimeSeriesInstances_Search" },
  {
    method: "POST",
    path: "/timeseries/instances/suggest",
    operationId: "TimeSeriesInstances_Suggest",
  },
  { method: "GET", path: "/timeseries/modelSettings", operationId: "ModelSettings_Get" },
  { method: "PATCH", path: "/timeseries/modelSettings", operationId: "ModelSettings_Update" },
  { method: "POST", path: "/timeseries/query", operationId: "Query_Execute" },
  { method: "GET", path: "/timeseries/types", operationId: "TimeSeriesTypes_Get" },
  { method: "POST", path: "/timeseries/types/$batch", operationId: "TimeSeriesTypes_ExecuteBatch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload accepted or returned by the data plane. */
export type JsonValue = unknown;

/** Time range used by availability, event schema and query operations. */
export interface DateTimeRange {
  readonly from: string;
  readonly to: string;
}

/** Time series ID: one or more primitive values identifying an instance. */
export type TimeSeriesId = readonly (string | number | boolean)[];

/** Query-string parameters shared by every operation. */
export interface CommonParams {
  /** Version of the API, defaults to `2018-11-01-preview`. */
  apiVersion?: string;
  /** Optional client request ID sent as `x-ms-client-request-id`. */
  clientRequestId?: string;
  /** Optional client session ID sent as `x-ms-client-session-id`. */
  clientSessionId?: string;
}

/** Parameters of `GET /availability`. */
export interface AvailabilityParams extends CommonParams {
  /** `warmstore` or `coldstore`; defaults to cold store. */
  storeType?: string;
}

/** Parameters of `POST /eventSchema`. */
export interface EventSchemaParams extends CommonParams {
  storeType?: string;
  /** Search span of the event schema request. */
  body: { searchSpan: DateTimeRange };
}

/** Parameters of paged `GET` operations. */
export interface PagedParams extends CommonParams {
  /** Continuation token from the previous page. */
  continuationToken?: string;
}

/** Parameters of `$batch` operations. */
export interface BatchParams extends CommonParams {
  body: Record<string, JsonValue>;
}

/** Parameters of `POST /timeseries/instances/search`. */
export interface SearchInstancesParams extends PagedParams {
  body: Record<string, JsonValue>;
}

/** Parameters of `POST /timeseries/instances/suggest`. */
export interface SuggestInstancesParams extends CommonParams {
  body: Record<string, JsonValue>;
}

/** Parameters of `POST /timeseries/query`. */
export interface QueryParams extends PagedParams {
  storeType?: string;
  body: Record<string, JsonValue>;
}

/** Parameters of `PATCH /timeseries/modelSettings`. */
export interface UpdateModelSettingsParams extends CommonParams {
  body: Record<string, JsonValue>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Optional API version override. */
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2018-11-01-preview";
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

/**
 * Typed client for the Azure Time Series Insights data plane.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://my-env.env.timeseries.azure.com", token });
 * const availability = await client.getAvailability();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /availability` — event availability and distribution. */
  async getAvailability(
    params: AvailabilityParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/availability",
      this.query(params, { storeType: params.storeType }),
      undefined,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /eventSchema` — event schema for a search span. */
  async getEventSchema(params: EventSchemaParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "POST",
      "/eventSchema",
      this.query(params, { storeType: params.storeType }),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `GET /timeseries/hierarchies` — hierarchies in pages. */
  async getHierarchies(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/timeseries/hierarchies",
      this.pageQuery(params),
      undefined,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /timeseries/hierarchies/$batch` — batch hierarchy operations. */
  async executeHierarchiesBatch(
    params: BatchParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/timeseries/hierarchies/$batch",
      this.query(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `GET /timeseries/instances` — instances in pages. */
  async getInstances(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/timeseries/instances",
      this.pageQuery(params),
      undefined,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /timeseries/instances/$batch` — batch instance operations. */
  async executeInstancesBatch(
    params: BatchParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/timeseries/instances/$batch",
      this.query(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /timeseries/instances/search` — search instances. */
  async searchInstances(
    params: SearchInstancesParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/timeseries/instances/search",
      this.pageQuery(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /timeseries/instances/suggest` — suggest search keywords. */
  async suggestInstances(
    params: SuggestInstancesParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/timeseries/instances/suggest",
      this.query(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `GET /timeseries/modelSettings` — model settings. */
  async getModelSettings(
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/timeseries/modelSettings",
      this.query(params),
      undefined,
      options,
      this.extraHeaders(params)
    );
  }

  /** `PATCH /timeseries/modelSettings` — update model settings. */
  async updateModelSettings(
    params: UpdateModelSettingsParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "PATCH",
      "/timeseries/modelSettings",
      this.query(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /timeseries/query` — execute a time series query. */
  async executeQuery(params: QueryParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "POST",
      "/timeseries/query",
      this.pageQuery(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  /** `GET /timeseries/types` — types in pages. */
  async getTypes(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/timeseries/types",
      this.pageQuery(params),
      undefined,
      options,
      this.extraHeaders(params)
    );
  }

  /** `POST /timeseries/types/$batch` — batch type operations. */
  async executeTypesBatch(params: BatchParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "POST",
      "/timeseries/types/$batch",
      this.query(params),
      params.body,
      options,
      this.extraHeaders(params)
    );
  }

  private query(
    params: CommonParams,
    extra: Record<string, QueryValue> = {}
  ): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      ...extra,
    };
  }

  private pageQuery(params: PagedParams & { storeType?: string }): Record<string, QueryValue> {
    return this.query(params, {
      continuationToken: params.continuationToken,
      storeType: params.storeType,
    });
  }

  private extraHeaders(params: CommonParams): Record<string, string> {
    const out: Record<string, string> = {};
    if (params.clientRequestId !== undefined) {
      out["x-ms-client-request-id"] = params.clientRequestId;
    }
    if (params.clientSessionId !== undefined) {
      out["x-ms-client-session-id"] = params.clientSessionId;
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
