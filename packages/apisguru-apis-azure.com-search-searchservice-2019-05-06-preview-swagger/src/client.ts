/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Search service API
 * (`apisguru-apis-azure.com-search-searchservice-2019-05-06-preview-swagger`).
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
  { method: "GET", path: "/servicestats", operationId: "GetServiceStatistics" },
  { method: "GET", path: "/skillsets", operationId: "Skillsets_List" },
  { method: "POST", path: "/skillsets", operationId: "Skillsets_Create" },
  { method: "DELETE", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_Delete" },
  { method: "GET", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_Get" },
  { method: "PUT", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_CreateOrUpdate" },
  { method: "GET", path: "/synonymmaps", operationId: "SynonymMaps_List" },
  { method: "POST", path: "/synonymmaps", operationId: "SynonymMaps_Create" },
  { method: "DELETE", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_Delete" },
  { method: "GET", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_Get" },
  { method: "PUT", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object as exchanged with the search service. */
export type JsonObject = Record<string, unknown>;

/** HTTP verbs used by the search service. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Common per-request Azure search options. */
export interface RequestOptions {
  /** Correlation id sent as the `client-request-id` header. */
  clientRequestId?: string;
  /** `If-Match` precondition header. */
  ifMatch?: string;
  /** `If-None-Match` precondition header. */
  ifNoneMatch?: string;
  /** `Prefer` header; defaults to `return=representation` for PUT writes. */
  prefer?: string;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Options for list operations supporting `$select`. */
export interface ListOptions extends RequestOptions {
  /** Comma-separated top-level property names, or `*` for all. */
  select?: string;
}

/** Options for index create-or-update, which can take the index offline. */
export interface IndexWriteOptions extends RequestOptions {
  /** Allows analyzers to be added by briefly taking the index offline. */
  allowIndexDowntime?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service root, defaults to `https://azure.local`. */
  baseUrl?: string;
  /** API key sent as the `api-key` header. */
  apiKey?: string;
  /** API version query value, defaults to `2019-05-06-Preview`. */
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
const DEFAULT_API_VERSION = "2019-05-06-Preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_NAME = /['/\\?#\u0000-\u001f]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validates an OData resource name and renders it inside `('...')`. */
function odataSegment(name: string): string {
  if (name.length === 0 || UNSAFE_NAME.test(name) || name.includes("..")) {
    throw new Error(`Invalid resource name: ${name}`);
  }
  return `('${name}')`;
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

/** Internal request description consumed by {@link OrchidClient.send}. */
interface CallOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  clientRequestId?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
  prefer?: string;
  signal?: AbortSignal;
}

/** Data source operations group. */
export interface DataSourcesApi {
  list(opts?: ListOptions): Promise<JsonObject>;
  create(body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  get(name: string, opts?: RequestOptions): Promise<JsonObject>;
  createOrUpdate(name: string, body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  delete(name: string, opts?: RequestOptions): Promise<void>;
}

/** Indexer operations group. */
export interface IndexersApi {
  list(opts?: ListOptions): Promise<JsonObject>;
  create(body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  get(name: string, opts?: RequestOptions): Promise<JsonObject>;
  createOrUpdate(name: string, body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  delete(name: string, opts?: RequestOptions): Promise<void>;
  reset(name: string, opts?: RequestOptions): Promise<void>;
  run(name: string, opts?: RequestOptions): Promise<void>;
  getStatus(name: string, opts?: RequestOptions): Promise<JsonObject>;
}

/** Index operations group. */
export interface IndexesApi {
  list(opts?: ListOptions): Promise<JsonObject>;
  create(body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  get(name: string, opts?: RequestOptions): Promise<JsonObject>;
  createOrUpdate(name: string, body: JsonObject, opts?: IndexWriteOptions): Promise<JsonObject>;
  delete(name: string, opts?: RequestOptions): Promise<void>;
  analyze(name: string, body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  getStatistics(name: string, opts?: RequestOptions): Promise<JsonObject>;
}

/** Skillset operations group. */
export interface SkillsetsApi {
  list(opts?: ListOptions): Promise<JsonObject>;
  create(body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  get(name: string, opts?: RequestOptions): Promise<JsonObject>;
  createOrUpdate(name: string, body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  delete(name: string, opts?: RequestOptions): Promise<void>;
}

/** Synonym map operations group. */
export interface SynonymMapsApi {
  list(opts?: ListOptions): Promise<JsonObject>;
  create(body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  get(name: string, opts?: RequestOptions): Promise<JsonObject>;
  createOrUpdate(name: string, body: JsonObject, opts?: RequestOptions): Promise<JsonObject>;
  delete(name: string, opts?: RequestOptions): Promise<void>;
}

/**
 * Typed client for the Azure Cognitive Search service API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://svc.search.windows.net", apiKey: key });
 * const indexes = await client.indexes.list();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly dataSources: DataSourcesApi;
  readonly indexers: IndexersApi;
  readonly indexes: IndexesApi;
  readonly skillsets: SkillsetsApi;
  readonly synonymMaps: SynonymMapsApi;

  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    this.dataSources = {
      list: (opts = {}) => this.execute("GET", "/datasources", { query: { $select: opts.select }, ...opts }),
      create: (body, opts = {}) => this.execute("POST", "/datasources", { ...opts, body }),
      get: (name, opts = {}) => this.execute("GET", `/datasources${odataSegment(name)}`, opts),
      createOrUpdate: (name, body, opts = {}) =>
        this.execute("PUT", `/datasources${odataSegment(name)}`, { ...opts, body }),
      delete: (name, opts = {}) => this.execute("DELETE", `/datasources${odataSegment(name)}`, opts),
    };
    this.indexers = {
      list: (opts = {}) => this.execute("GET", "/indexers", { query: { $select: opts.select }, ...opts }),
      create: (body, opts = {}) => this.execute("POST", "/indexers", { ...opts, body }),
      get: (name, opts = {}) => this.execute("GET", `/indexers${odataSegment(name)}`, opts),
      createOrUpdate: (name, body, opts = {}) =>
        this.execute("PUT", `/indexers${odataSegment(name)}`, { ...opts, body }),
      delete: (name, opts = {}) => this.execute("DELETE", `/indexers${odataSegment(name)}`, opts),
      reset: (name, opts = {}) => this.execute("POST", `/indexers${odataSegment(name)}/search.reset`, opts),
      run: (name, opts = {}) => this.execute("POST", `/indexers${odataSegment(name)}/search.run`, opts),
      getStatus: (name, opts = {}) =>
        this.execute("GET", `/indexers${odataSegment(name)}/search.status`, opts),
    };
    this.indexes = {
      list: (opts = {}) => this.execute("GET", "/indexes", { query: { $select: opts.select }, ...opts }),
      create: (body, opts = {}) => this.execute("POST", "/indexes", { ...opts, body }),
      get: (name, opts = {}) => this.execute("GET", `/indexes${odataSegment(name)}`, opts),
      createOrUpdate: (name, body, opts = {}) =>
        this.execute("PUT", `/indexes${odataSegment(name)}`, {
          ...opts,
          body,
          query: {
            allowIndexDowntime:
              opts.allowIndexDowntime === undefined ? undefined : opts.allowIndexDowntime,
          },
        }),
      delete: (name, opts = {}) => this.execute("DELETE", `/indexes${odataSegment(name)}`, opts),
      analyze: (name, body, opts = {}) =>
        this.execute("POST", `/indexes${odataSegment(name)}/search.analyze`, { ...opts, body }),
      getStatistics: (name, opts = {}) =>
        this.execute("GET", `/indexes${odataSegment(name)}/search.stats`, opts),
    };
    this.skillsets = {
      list: (opts = {}) => this.execute("GET", "/skillsets", { query: { $select: opts.select }, ...opts }),
      create: (body, opts = {}) => this.execute("POST", "/skillsets", { ...opts, body }),
      get: (name, opts = {}) => this.execute("GET", `/skillsets${odataSegment(name)}`, opts),
      createOrUpdate: (name, body, opts = {}) =>
        this.execute("PUT", `/skillsets${odataSegment(name)}`, { ...opts, body }),
      delete: (name, opts = {}) => this.execute("DELETE", `/skillsets${odataSegment(name)}`, opts),
    };
    this.synonymMaps = {
      list: (opts = {}) =>
        this.execute("GET", "/synonymmaps", { query: { $select: opts.select }, ...opts }),
      create: (body, opts = {}) => this.execute("POST", "/synonymmaps", { ...opts, body }),
      get: (name, opts = {}) => this.execute("GET", `/synonymmaps${odataSegment(name)}`, opts),
      createOrUpdate: (name, body, opts = {}) =>
        this.execute("PUT", `/synonymmaps${odataSegment(name)}`, { ...opts, body }),
      delete: (name, opts = {}) => this.execute("DELETE", `/synonymmaps${odataSegment(name)}`, opts),
    };
  }

  /** `GET /servicestats` — service level counters and limits. */
  getServiceStatistics(opts: RequestOptions = {}): Promise<JsonObject> {
    return this.execute("GET", "/servicestats", opts);
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private execute<T = JsonObject>(
    method: HttpMethod,
    path: string,
    opts: CallOptions
  ): Promise<T> {
    return this.send<T>(method, path, opts);
  }

  private async send<T>(method: HttpMethod, path: string, opts: CallOptions): Promise<T> {
    const url = this.buildUrl(path, opts.query);
    const prefer = opts.prefer ?? (method === "PUT" && opts.body !== undefined ? "return=representation" : undefined);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (opts.clientRequestId !== undefined) {
          headers.set("client-request-id", sanitizeHeaderValue(opts.clientRequestId));
        }
        if (opts.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(opts.ifMatch));
        }
        if (opts.ifNoneMatch !== undefined) {
          headers.set("If-None-Match", sanitizeHeaderValue(opts.ifNoneMatch));
        }
        if (prefer !== undefined) {
          headers.set("Prefer", sanitizeHeaderValue(prefer));
        }
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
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
        opts.signal?.removeEventListener("abort", forwardAbort);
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
