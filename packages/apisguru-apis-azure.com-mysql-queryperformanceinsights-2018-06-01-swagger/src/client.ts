/**
 * Zero-dependency TypeScript SDK for the Azure MySQL Query Performance Insights API
 * (`apisguru-apis-azure.com-mysql-queryperformanceinsights-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUERY_TEXTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/queryTexts";
const TOP_QUERY_STATISTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/topQueryStatistics";
const WAIT_STATISTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/waitStatistics";

/** 100% of the operations defined in the Query Performance Insights OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUERY_TEXTS_PATH, operationId: "QueryTexts_ListByServer" },
  { method: "GET", path: `${QUERY_TEXTS_PATH}/{queryId}`, operationId: "QueryTexts_Get" },
  { method: "GET", path: TOP_QUERY_STATISTICS_PATH, operationId: "TopQueryStatistics_ListByServer" },
  {
    method: "GET",
    path: `${TOP_QUERY_STATISTICS_PATH}/{queryStatisticId}`,
    operationId: "TopQueryStatistics_Get",
  },
  { method: "GET", path: WAIT_STATISTICS_PATH, operationId: "WaitStatistics_ListByServer" },
  {
    method: "GET",
    path: `${WAIT_STATISTICS_PATH}/{waitStatisticsId}`,
    operationId: "WaitStatistics_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter map, where an array is serialised as repeated `key=value` pairs. */
export type QueryParams = Readonly<Record<string, QueryValue | readonly string[]>>;

/** Common Azure Resource Manager proxy-resource fields. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The properties of a query text. */
export interface QueryTextProperties {
  readonly queryId?: string;
  readonly queryText?: string;
}

/** Represents a Query Text. */
export interface QueryText extends ArmResource {
  readonly properties?: QueryTextProperties;
}

/** A list of query texts. */
export interface QueryTextsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryText[];
}

/** The properties of a query statistic. */
export interface QueryStatisticProperties {
  readonly aggregationFunction?: string;
  readonly databaseNames?: readonly string[];
  readonly endTime?: string;
  readonly metricDisplayName?: string;
  readonly metricName?: string;
  readonly metricValue?: number;
  readonly metricValueUnit?: string;
  readonly queryExecutionCount?: number;
  readonly queryId?: string;
  readonly startTime?: string;
}

/** Represents a Query Statistic. */
export interface QueryStatistic extends ArmResource {
  readonly properties?: QueryStatisticProperties;
}

/** The properties for input to get top query statistics. */
export interface TopQueryStatisticsInputProperties {
  readonly aggregationFunction: string;
  readonly aggregationWindow: string;
  readonly numberOfTopQueries: number;
  readonly observationEndTime: string;
  readonly observationStartTime: string;
  readonly observedMetric: string;
}

/** Input to get top query statistics. */
export interface TopQueryStatisticsInput {
  readonly properties: TopQueryStatisticsInputProperties;
}

/** A list of query statistics. */
export interface TopQueryStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryStatistic[];
}

/** The properties of a wait statistic. */
export interface WaitStatisticProperties {
  readonly count?: number;
  readonly databaseName?: string;
  readonly endTime?: string;
  readonly eventName?: string;
  readonly eventTypeName?: string;
  readonly queryId?: number;
  readonly startTime?: string;
  readonly totalTimeInMs?: number;
  readonly userId?: number;
}

/** Represents a Wait Statistic. */
export interface WaitStatistic extends ArmResource {
  readonly properties?: WaitStatisticProperties;
}

/** The properties for input to get wait statistics. */
export interface WaitStatisticsInputProperties {
  readonly aggregationWindow: string;
  readonly observationEndTime: string;
  readonly observationStartTime: string;
}

/** Input to get wait statistics. */
export interface WaitStatisticsInput {
  readonly properties: WaitStatisticsInputProperties;
}

/** A list of wait statistics. */
export interface WaitStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly WaitStatistic[];
}

/** Path parameters shared by every server-scoped operation. */
export interface ServerPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Constructor options for {@link MySqlQueryPerformanceInsightsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  for (const part of value.split(/[/\\]/)) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

function applyQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the Azure MySQL Query Performance Insights API.
 *
 * @example
 * const client = new MySqlQueryPerformanceInsightsClient({ token: process.env.AZURE_TOKEN });
 * const texts = await client.queryTextsListByServer(
 *   { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" },
 *   ["1", "2"]
 * );
 */
export class MySqlQueryPerformanceInsightsClient {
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
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /** `GET .../queryTexts` - retrieve the Query-Store query texts for the given query IDs. */
  async queryTextsListByServer(
    params: ServerPathParams,
    queryIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<QueryTextsResultList> {
    const path = fillPath(QUERY_TEXTS_PATH, { ...params });
    return this.send<QueryTextsResultList>("GET", path, {
      query: { queryIds },
      signal: options.signal,
    });
  }

  /** `GET .../queryTexts/{queryId}` - retrieve the Query-Store query text for one query ID. */
  async queryTextsGet(
    params: ServerPathParams,
    queryId: string,
    options: RequestOptions = {}
  ): Promise<QueryText> {
    const path = fillPath(`${QUERY_TEXTS_PATH}/{queryId}`, { ...params, queryId });
    return this.send<QueryText>("GET", path, { signal: options.signal });
  }

  /** `GET .../topQueryStatistics` - retrieve the Query-Store top queries for a metric and aggregation. */
  async topQueryStatisticsListByServer(
    params: ServerPathParams,
    body: TopQueryStatisticsInput,
    options: RequestOptions = {}
  ): Promise<TopQueryStatisticsResultList> {
    const path = fillPath(TOP_QUERY_STATISTICS_PATH, { ...params });
    return this.send<TopQueryStatisticsResultList>("GET", path, { body, signal: options.signal });
  }

  /** `GET .../topQueryStatistics/{queryStatisticId}` - retrieve one query statistic. */
  async topQueryStatisticsGet(
    params: ServerPathParams,
    queryStatisticId: string,
    options: RequestOptions = {}
  ): Promise<QueryStatistic> {
    const path = fillPath(`${TOP_QUERY_STATISTICS_PATH}/{queryStatisticId}`, {
      ...params,
      queryStatisticId,
    });
    return this.send<QueryStatistic>("GET", path, { signal: options.signal });
  }

  /** `GET .../waitStatistics` - retrieve wait statistics for an aggregation window. */
  async waitStatisticsListByServer(
    params: ServerPathParams,
    body: WaitStatisticsInput,
    options: RequestOptions = {}
  ): Promise<WaitStatisticsResultList> {
    const path = fillPath(WAIT_STATISTICS_PATH, { ...params });
    return this.send<WaitStatisticsResultList>("GET", path, { body, signal: options.signal });
  }

  /** `GET .../waitStatistics/{waitStatisticsId}` - retrieve one wait statistic. */
  async waitStatisticsGet(
    params: ServerPathParams,
    waitStatisticsId: string,
    options: RequestOptions = {}
  ): Promise<WaitStatistic> {
    const path = fillPath(`${WAIT_STATISTICS_PATH}/{waitStatisticsId}`, {
      ...params,
      waitStatisticsId,
    });
    return this.send<WaitStatistic>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new MySqlQueryPerformanceInsightsClient(options)`. */
export function createClient(options: ClientOptions = {}): MySqlQueryPerformanceInsightsClient {
  return new MySqlQueryPerformanceInsightsClient(options);
}
