/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Queries API
 * (`apisguru-apis-azure.com-sql-queries-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Azure SQL Database Queries OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries",
    operationId: "Queries_ListByDatabase",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries/{queryId}/queryText",
    operationId: "QueryTexts_ListByQuery",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries/{queryId}/statistics",
    operationId: "QueryStatistics_ListByQuery",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Unit of measurement of a query metric. */
export type QueryMetricUnit = "percentage" | "KB" | "microseconds";

/** A single measured metric of a query interval. */
export interface QueryMetric {
  readonly displayName?: string;
  readonly name?: string;
  readonly unit?: QueryMetricUnit;
  readonly value?: number;
}

/** A measured interval of a database query. */
export interface QueryInterval {
  readonly executionCount?: number;
  readonly intervalStartTime?: string;
  readonly metrics?: readonly QueryMetric[];
}

/** Aggregated statistics of a database query. */
export interface QueryStatistic {
  readonly intervals?: readonly QueryInterval[];
  readonly queryId?: string;
}

/** Response of the query statistics endpoint. */
export interface QueryStatisticListResult {
  readonly value: readonly QueryStatistic[];
}

/** Text of a database query. */
export interface QueryText {
  readonly name?: string;
  readonly queryText?: string;
  readonly type?: string;
}

/** Response of the query text endpoint. */
export interface QueryTextListResult {
  readonly value: readonly QueryText[];
}

/** Metric used to order the top queries. */
export type QueryObservedMetricType = "cpu" | "io" | "logio" | "duration" | "executionCount";

/** Function aggregating each query's metrics. */
export type QueryAggregationFunction = "min" | "max" | "avg" | "sum";

/** Execution type filter applied to returned query instances. */
export type QueryExecutionType = "any" | "regular" | "irregular" | "aborted" | "exception";

/** A top query entry of a database. */
export interface TopQueries {
  readonly aggregationFunction?: QueryAggregationFunction;
  readonly executionType?: QueryExecutionType;
  readonly intervalType?: string;
  readonly numberOfTopQueries?: number;
  readonly observationEndTime?: string;
  readonly observationStartTime?: string;
  readonly observedMetric?: QueryObservedMetricType;
  readonly queries?: readonly QueryStatistic[];
}

/** Response of the top queries endpoint. */
export interface TopQueriesListResult {
  readonly value: readonly TopQueries[];
}

/** Identifies the database whose queries are inspected. */
export interface DatabaseScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly databaseName: string;
}

/** Identifies a single query inside a database. */
export interface QueryScope extends DatabaseScope {
  readonly queryId: string;
}

/** Constructor options for {@link SqlQueriesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2014-04-01`. */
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
const DEFAULT_API_VERSION = "2014-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const TOP_QUERIES_PATH = `${DATABASE_PATH}/topQueries`;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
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

/**
 * Typed client for the Azure SQL Database Queries management API.
 *
 * @example
 * const client = new SqlQueriesClient({ token: process.env.AZURE_TOKEN });
 * const top = await client.listTopQueriesByDatabase(scope);
 */
export class SqlQueriesClient {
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

  /** `GET .../topQueries` - gets a list of top queries by database. */
  async listTopQueries(
    scope: DatabaseScope,
    options: RequestOptions = {}
  ): Promise<TopQueriesListResult> {
    const path = fillPath(TOP_QUERIES_PATH, { ...scope });
    return this.send<TopQueriesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../topQueries/{queryId}/queryText` - gets a query's text. */
  async listQueryText(
    scope: QueryScope,
    options: RequestOptions = {}
  ): Promise<QueryTextListResult> {
    const path = fillPath(`${TOP_QUERIES_PATH}/{queryId}/queryText`, { ...scope });
    return this.send<QueryTextListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../topQueries/{queryId}/statistics` - lists a query's statistics. */
  async listQueryStatistics(
    scope: QueryScope,
    options: RequestOptions = {}
  ): Promise<QueryStatisticListResult> {
    const path = fillPath(`${TOP_QUERIES_PATH}/{queryId}/statistics`, { ...scope });
    return this.send<QueryStatisticListResult>("GET", path, { signal: options.signal });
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

/** Convenience factory mirroring `new SqlQueriesClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlQueriesClient {
  return new SqlQueriesClient(options);
}
