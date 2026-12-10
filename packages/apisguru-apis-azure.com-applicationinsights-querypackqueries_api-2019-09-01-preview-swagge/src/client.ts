/**
 * Zero-dependency TypeScript SDK for the Azure Log Analytics Query Packs API
 * (`apisguru-apis-azure.com-applicationinsights-querypackqueries_api-2019-09-01-preview-swagge`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const QUERIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries";
const QUERY_PATH = `${QUERIES_PATH}/{queryId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: QUERIES_PATH, operationId: "Queries_List" },
  { method: "POST", path: `${QUERIES_PATH}/search`, operationId: "Queries_Search" },
  { method: "DELETE", path: QUERY_PATH, operationId: "Queries_Delete" },
  { method: "GET", path: QUERY_PATH, operationId: "Queries_Get" },
  { method: "PUT", path: QUERY_PATH, operationId: "Queries_Put" },
];

/** Default Azure Resource Manager origin from the OpenAPI servers block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version used when a call does not override it. */
export const DEFAULT_API_VERSION = "2019-09-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by Query Pack queries. */
export interface AzureResourceProperties {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties that define a Log Analytics QueryPack-Query resource. */
export interface LogAnalyticsQueryPackQueryProperties {
  readonly author?: string;
  readonly body: string;
  readonly categories?: readonly string[];
  readonly description?: string;
  readonly displayName: string;
  readonly labels?: readonly string[];
  readonly linkedResourceId?: string;
  readonly queryId?: string;
  readonly resourceTypes?: readonly string[];
  readonly timeCreated?: string;
  readonly timeModified?: string;
}

/** A Log Analytics QueryPack-Query definition. */
export interface LogAnalyticsQueryPackQuery extends AzureResourceProperties {
  readonly properties?: LogAnalyticsQueryPackQueryProperties;
}

/** Describes the list of Log Analytics QueryPack-Query resources. */
export interface LogAnalyticsQueryPackQueryListResult {
  readonly nextLink?: string;
  readonly value: readonly LogAnalyticsQueryPackQuery[];
}

/** Properties that define a Log Analytics QueryPack-Query search. */
export interface LogAnalyticsQueryPackQuerySearchProperties {
  readonly categories?: readonly string[];
  readonly labels?: readonly string[];
  readonly resourceTypes?: readonly string[];
}

/** Describe the format of an Error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Path parameters addressing the Query Pack that owns the queries. */
export type QueryPackPathParams = {
  subscriptionId: string;
  resourceGroupName: string;
  queryPackName: string;
};

/** Path parameters addressing one query inside a Query Pack. */
export type QueryPathParams = QueryPackPathParams & {
  queryId: string;
};

/** Paging and shaping options accepted by the list and search operations. */
export interface ListQueriesOptions {
  maxItemCount?: number;
  includeBody?: boolean;
  continuationToken?: string;
  apiVersion?: string;
}

/** Options accepted by the single-query operations. */
export interface QueryOptions {
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token or token provider used for the `Authorization` header. */
  bearerToken?: string | (() => string | Promise<string>);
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Log Analytics Query Packs API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const result = await client.listQueries({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   queryPackName: "pack",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string>,
    query?: Record<string, QueryValue>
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
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../queries` — list the queries of a Query Pack. */
  async listQueries(
    params: QueryPackPathParams,
    options: ListQueriesOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPackQueryListResult> {
    return this.request<LogAnalyticsQueryPackQueryListResult>(
      "GET",
      QUERIES_PATH,
      params,
      this.pagingQuery(options),
      undefined,
      requestOptions
    );
  }

  /** `POST .../queries/search` — search the queries of a Query Pack. */
  async searchQueries(
    params: QueryPackPathParams,
    body: LogAnalyticsQueryPackQuerySearchProperties,
    options: ListQueriesOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPackQueryListResult> {
    return this.request<LogAnalyticsQueryPackQueryListResult>(
      "POST",
      `${QUERIES_PATH}/search`,
      params,
      this.pagingQuery(options),
      body,
      requestOptions
    );
  }

  /** `GET .../queries/{queryId}` — read one query. */
  async getQuery(
    params: QueryPathParams,
    options: QueryOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPackQuery> {
    return this.request<LogAnalyticsQueryPackQuery>(
      "GET",
      QUERY_PATH,
      params,
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      requestOptions
    );
  }

  /** `PUT .../queries/{queryId}` — create or replace one query. */
  async putQuery(
    params: QueryPathParams,
    body: LogAnalyticsQueryPackQuery,
    options: QueryOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPackQuery> {
    return this.request<LogAnalyticsQueryPackQuery>(
      "PUT",
      QUERY_PATH,
      params,
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      requestOptions
    );
  }

  /** `DELETE .../queries/{queryId}` — remove one query. */
  async deleteQuery(
    params: QueryPathParams,
    options: QueryOptions = {},
    requestOptions: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      QUERY_PATH,
      params,
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      requestOptions
    );
  }

  private pagingQuery(options: ListQueriesOptions): Record<string, QueryValue> {
    return {
      "api-version": options.apiVersion ?? this.apiVersion,
      $top: options.maxItemCount,
      includeBody: options.includeBody,
      $skipToken: options.continuationToken,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        const token =
          typeof this.bearerToken === "function" ? await this.bearerToken() : this.bearerToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
