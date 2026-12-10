/**
 * Zero-dependency TypeScript SDK for the Azure Search service data plane
 * (`apisguru-apis-azure.com-search-searchservice-2015-02-28-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SearchService OpenAPI document. */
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

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object sent as a request body. */
export type JsonObject = Record<string, unknown>;

/** A datasource definition. */
export interface DataSource {
  readonly "@odata.etag"?: string;
  readonly name?: string;
  readonly description?: string;
  readonly type?: string;
  readonly credentials?: { readonly connectionString?: string };
  readonly container?: { readonly name?: string; readonly query?: string };
  readonly [key: string]: unknown;
}

/** Response from a List Datasources request. */
export interface DataSourceListResult {
  readonly value?: readonly DataSource[];
  readonly [key: string]: unknown;
}

/** An indexer definition. */
export interface Indexer {
  readonly "@odata.etag"?: string;
  readonly name?: string;
  readonly description?: string;
  readonly dataSourceName?: string;
  readonly targetIndexName?: string;
  readonly disabled?: boolean;
  readonly [key: string]: unknown;
}

/** Response from a List Indexers request. */
export interface IndexerListResult {
  readonly value?: readonly Indexer[];
  readonly [key: string]: unknown;
}

/** Current status and execution history of an indexer. */
export interface IndexerExecutionInfo {
  readonly status?: string;
  readonly lastResult?: unknown;
  readonly executionHistory?: readonly unknown[];
  readonly [key: string]: unknown;
}

/** An index definition. */
export interface Index {
  readonly "@odata.etag"?: string;
  readonly name?: string;
  readonly fields?: readonly unknown[];
  readonly [key: string]: unknown;
}

/** Response from a List Indexes request. */
export interface IndexListResult {
  readonly value?: readonly Index[];
  readonly [key: string]: unknown;
}

/** Statistics for a given index. */
export interface IndexGetStatisticsResult {
  readonly documentCount?: number;
  readonly storageSize?: number;
  readonly [key: string]: unknown;
}

/** Text and analysis components sent to the analyze operation. */
export interface AnalyzeRequest {
  readonly text: string;
  readonly analyzer?: string;
  readonly tokenizer?: string;
  readonly tokenFilters?: readonly string[];
  readonly charFilters?: readonly string[];
}

/** Information about a token returned by an analyzer. */
export interface TokenInfo {
  readonly token?: string;
  readonly startOffset?: number;
  readonly endOffset?: number;
  readonly position?: number;
}

/** The result of testing an analyzer on text. */
export interface AnalyzeResult {
  readonly tokens?: readonly TokenInfo[];
  readonly [key: string]: unknown;
}

/** Constructor options for {@link SearchServiceClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-02-28-Preview`. */
  apiVersion?: string;
  /** Admin or query key sent as `api-key`. */
  apiKey?: string;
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Value of the `client-request-id` header used for debugging. */
  readonly clientRequestId?: string;
  /** Value of the `If-Match` header (ETag precondition). */
  readonly ifMatch?: string;
  /** Value of the `If-None-Match` header (ETag precondition). */
  readonly ifNoneMatch?: string;
}

/** Options for the List Indexes operation. */
export interface ListIndexesOptions extends RequestOptions {
  /** Comma-separated list of index properties to retrieve, or `*` for all. */
  readonly select?: string;
}

/** Options for the Create Or Update Index operation. */
export interface CreateOrUpdateIndexOptions extends RequestOptions {
  /** Allows the index to be taken offline briefly while adding new analysis components. */
  readonly allowIndexDowntime?: boolean;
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
const DEFAULT_API_VERSION = "2015-02-28-Preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: JsonObject;
  readonly headers?: Record<string, string | undefined>;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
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

function optionalHeaders(options: RequestOptions): Record<string, string | undefined> {
  return {
    "client-request-id": options.clientRequestId,
    "If-Match": options.ifMatch,
    "If-None-Match": options.ifNoneMatch,
  };
}

/**
 * Typed client for the Azure Search service data plane.
 *
 * @example
 * const client = new SearchServiceClient({ apiKey: process.env.SEARCH_KEY });
 * const indexes = await client.listIndexes();
 */
export class SearchServiceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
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

  /** `GET /datasources` - lists all datasources available for the service. */
  async listDataSources(options: RequestOptions = {}): Promise<DataSourceListResult> {
    return this.send<DataSourceListResult>("GET", "/datasources", {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `POST /datasources` - creates a new datasource. */
  async createDataSource(body: JsonObject, options: RequestOptions = {}): Promise<DataSource> {
    return this.send<DataSource>("POST", "/datasources", {
      body,
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `GET /datasources('{dataSourceName}')` - retrieves a datasource definition. */
  async getDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<DataSource> {
    return this.send<DataSource>(
      "GET",
      fillPath("/datasources('{dataSourceName}')", { dataSourceName }),
      { headers: optionalHeaders(options), signal: options.signal }
    );
  }

  /** `PUT /datasources('{dataSourceName}')` - creates or updates a datasource. */
  async createOrUpdateDataSource(
    dataSourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.send<DataSource>(
      "PUT",
      fillPath("/datasources('{dataSourceName}')", { dataSourceName }),
      { body, headers: optionalHeaders(options), signal: options.signal }
    );
  }

  /** `DELETE /datasources('{dataSourceName}')` - deletes a datasource. */
  async deleteDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath("/datasources('{dataSourceName}')", { dataSourceName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `GET /indexers` - lists all indexers available for the service. */
  async listIndexers(options: RequestOptions = {}): Promise<IndexerListResult> {
    return this.send<IndexerListResult>("GET", "/indexers", {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `POST /indexers` - creates a new indexer. */
  async createIndexer(body: JsonObject, options: RequestOptions = {}): Promise<Indexer> {
    return this.send<Indexer>("POST", "/indexers", {
      body,
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `GET /indexers('{indexerName}')` - retrieves an indexer definition. */
  async getIndexer(indexerName: string, options: RequestOptions = {}): Promise<Indexer> {
    return this.send<Indexer>("GET", fillPath("/indexers('{indexerName}')", { indexerName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `PUT /indexers('{indexerName}')` - creates or updates an indexer. */
  async createOrUpdateIndexer(
    indexerName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<Indexer> {
    return this.send<Indexer>("PUT", fillPath("/indexers('{indexerName}')", { indexerName }), {
      body,
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `DELETE /indexers('{indexerName}')` - deletes an indexer. */
  async deleteIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath("/indexers('{indexerName}')", { indexerName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `POST /indexers('{indexerName}')/search.reset` - resets an indexer's change tracking state. */
  async resetIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", fillPath("/indexers('{indexerName}')/search.reset", { indexerName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `POST /indexers('{indexerName}')/search.run` - runs an indexer on-demand. */
  async runIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", fillPath("/indexers('{indexerName}')/search.run", { indexerName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `GET /indexers('{indexerName}')/search.status` - returns indexer status and history. */
  async getIndexerStatus(indexerName: string, options: RequestOptions = {}): Promise<IndexerExecutionInfo> {
    return this.send<IndexerExecutionInfo>(
      "GET",
      fillPath("/indexers('{indexerName}')/search.status", { indexerName }),
      { headers: optionalHeaders(options), signal: options.signal }
    );
  }

  /** `GET /indexes` - lists all indexes available for the service. */
  async listIndexes(options: ListIndexesOptions = {}): Promise<IndexListResult> {
    return this.send<IndexListResult>("GET", "/indexes", {
      query: { "$select": options.select },
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `POST /indexes` - creates a new index. */
  async createIndex(body: JsonObject, options: RequestOptions = {}): Promise<Index> {
    return this.send<Index>("POST", "/indexes", {
      body,
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `GET /indexes('{indexName}')` - retrieves an index definition. */
  async getIndex(indexName: string, options: RequestOptions = {}): Promise<Index> {
    return this.send<Index>("GET", fillPath("/indexes('{indexName}')", { indexName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `PUT /indexes('{indexName}')` - creates or updates an index. */
  async createOrUpdateIndex(
    indexName: string,
    body: JsonObject,
    options: CreateOrUpdateIndexOptions = {}
  ): Promise<Index> {
    return this.send<Index>("PUT", fillPath("/indexes('{indexName}')", { indexName }), {
      body,
      query: { allowIndexDowntime: options.allowIndexDowntime },
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `DELETE /indexes('{indexName}')` - deletes an index and its documents. */
  async deleteIndex(indexName: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath("/indexes('{indexName}')", { indexName }), {
      headers: optionalHeaders(options),
      signal: options.signal,
    });
  }

  /** `POST /indexes('{indexName}')/search.analyze` - shows how an analyzer breaks text into tokens. */
  async analyzeIndex(indexName: string, body: AnalyzeRequest, options: RequestOptions = {}): Promise<AnalyzeResult> {
    return this.send<AnalyzeResult>(
      "POST",
      fillPath("/indexes('{indexName}')/search.analyze", { indexName }),
      {
        body: {
          text: body.text,
          analyzer: body.analyzer,
          tokenizer: body.tokenizer,
          tokenFilters: body.tokenFilters === undefined ? undefined : [...body.tokenFilters],
          charFilters: body.charFilters === undefined ? undefined : [...body.charFilters],
        },
        headers: optionalHeaders(options),
        signal: options.signal,
      }
    );
  }

  /** `GET /indexes('{indexName}')/search.stats` - returns index document count and storage usage. */
  async getIndexStatistics(indexName: string, options: RequestOptions = {}): Promise<IndexGetStatisticsResult> {
    return this.send<IndexGetStatisticsResult>(
      "GET",
      fillPath("/indexes('{indexName}')/search.stats", { indexName }),
      { headers: optionalHeaders(options), signal: options.signal }
    );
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
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(key, value));
          }
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.apiKey !== undefined) {
          headers.set("api-key", sanitizeHeaderValue("api-key", this.apiKey));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", this.token)}`);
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

/** Convenience factory mirroring `new SearchServiceClient(options)`. */
export function createClient(options: ClientOptions = {}): SearchServiceClient {
  return new SearchServiceClient(options);
}
