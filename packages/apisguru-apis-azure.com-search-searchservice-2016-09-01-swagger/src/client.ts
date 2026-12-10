/**
 * Zero-dependency TypeScript SDK for the Azure Search Service API
 * (`apisguru-apis-azure.com-search-searchservice-2016-09-01-swagger`).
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
  { method: "GET", path: "/datasources", operationId: "DataSources_List" },
  { method: "POST", path: "/datasources", operationId: "DataSources_Create" },
  { method: "DELETE", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Delete" },
  { method: "GET", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Get" },
  { method: "PUT", path: "/datasources('{dataSourceName}')", operationId: "DataSources_CreateOrUpdate" },
  { method: "GET", path: "/indexers", operationId: "Indexers_List" },
  { method: "POST", path: "/indexers", operationId: "Indexers_Create" },
  { method: "DELETE", path: "/indexers('{indexerName}')", operationId: "Indexers_Delete" },
  { method: "GET", path: "/indexers('{indexerName}')", operationId: "Indexers_Get" },
  { method: "PUT", path: "/indexers('{indexerName}')", operationId: "Indexers_CreateOrUpdate" },
  { method: "POST", path: "/indexers('{indexerName}')/search.reset", operationId: "Indexers_Reset" },
  { method: "POST", path: "/indexers('{indexerName}')/search.run", operationId: "Indexers_Run" },
  { method: "GET", path: "/indexers('{indexerName}')/search.status", operationId: "Indexers_GetStatus" },
  { method: "GET", path: "/indexes", operationId: "Indexes_List" },
  { method: "POST", path: "/indexes", operationId: "Indexes_Create" },
  { method: "DELETE", path: "/indexes('{indexName}')", operationId: "Indexes_Delete" },
  { method: "GET", path: "/indexes('{indexName}')", operationId: "Indexes_Get" },
  { method: "PUT", path: "/indexes('{indexName}')", operationId: "Indexes_CreateOrUpdate" },
  { method: "POST", path: "/indexes('{indexName}')/search.analyze", operationId: "Indexes_Analyze" },
  { method: "GET", path: "/indexes('{indexName}')/search.stats", operationId: "Indexes_GetStatistics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload sent as a request body. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Query-string parameters (`api-version`, `$select`, `allowIndexDowntime`, ...). */
  query?: Record<string, ParamValue>;
  /** JSON request body for `PUT`, `POST` and `PATCH` operations. */
  body?: JsonBody;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (default `2016-09-01`). */
  apiVersion?: string;
  /** API key sent as `api-key` (Azure Search admin or query key). */
  apiKey?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2016-09-01";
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

function encodeParam(value: ParamValue): string {
  return encodeURIComponent(String(value));
}

function fillPath(template: string, params: Record<string, ParamValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeParam(value);
  });
}

/**
 * Typed client for the Azure Search Service API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, baseUrl: "https://svc.search.windows.net" });
 * const indexes = await client.call("GET", "/indexes");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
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

  /** Escape a single path segment (empty input is rejected). */
  segment(value: string): string {
    if (value.length === 0) {
      throw new Error("Path segment must not be empty");
    }
    return encodeParam(value);
  }

  /**
   * Invoke any operation by method and OpenAPI path template.
   * `{param}` placeholders are filled from `pathParams` and strictly
   * percent-encoded; `api-version` is added unless overridden.
   */
  async call(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = fillPath(pathTemplate, pathParams);
    const query: Record<string, ParamValue> = { "api-version": this.apiVersion, ...options.query };
    return this.request(method.toUpperCase(), path, query, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    options: RequestOptions
  ): Promise<unknown> {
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
