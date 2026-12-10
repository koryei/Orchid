/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Search service API
 * (`apisguru-apis-azure.com-search-searchservice-2019-05-06-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { serializeBody, type AnalyzeRequest, type Json, type RequestBody, type Resource } from "./body";

export type { AnalyzeRequest, Json, RequestBody, Resource };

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

/** Response envelope shared by every list operation. */
export interface ListResult {
  value?: Json[];
}

/** Current status and execution history of an indexer. */
export interface IndexerExecutionInfo {
  status?: string;
  lastResult?: Json;
  executionHistory?: Json[];
  limits?: Json;
}

/** Statistics for a given index. */
export interface IndexGetStatisticsResult {
  documentCount?: number;
  storageSize?: number;
}

/** Service-level counters and limits. */
export interface ServiceStatistics {
  counters?: Json;
  limits?: Json;
}

/** Information about a token returned by an analyzer. */
export interface TokenInfo {
  token?: string;
  startOffset?: number;
  endOffset?: number;
  position?: number;
}

/** Result of testing an analyzer on text. */
export interface AnalyzeResult {
  tokens?: TokenInfo[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (2019-05-06). */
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

/** Optional parameters shared by every operation. */
export interface CommonParams {
  apiVersion?: string;
  clientRequestId?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
  prefer?: "return=representation";
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: Json | undefined;

  constructor(message: string, status: number, body: Json | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2019-05-06";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const DATASOURCES = "/datasources";
const DATASOURCE = "/datasources('{dataSourceName}')";
const INDEXERS = "/indexers";
const INDEXER = "/indexers('{indexerName}')";
const INDEXER_RESET = "/indexers('{indexerName}')/search.reset";
const INDEXER_RUN = "/indexers('{indexerName}')/search.run";
const INDEXER_STATUS = "/indexers('{indexerName}')/search.status";
const INDEXES = "/indexes";
const INDEX = "/indexes('{indexName}')";
const INDEX_ANALYZE = "/indexes('{indexName}')/search.analyze";
const INDEX_STATS = "/indexes('{indexName}')/search.stats";
const SERVICE_STATS = "/servicestats";
const SKILLSETS = "/skillsets";
const SKILLSET = "/skillsets('{skillsetName}')";
const SYNONYMMAPS = "/synonymmaps";
const SYNONYMMAP = "/synonymmaps('{synonymMapName}')";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_full, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): Json | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Cognitive Search service API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://mysearch.search.windows.net" });
 * const indexes = await client.indexesList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /datasources` — lists all datasources of the service. */
  dataSourcesList(params: CommonParams = {}, options: RequestOptions = {}): Promise<ListResult> {
    return this.call<ListResult>("GET", DATASOURCES, {}, params, options);
  }

  /** `POST /datasources` — creates a datasource. */
  dataSourcesCreate(body: Json, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("POST", DATASOURCES, {}, params, options, body);
  }

  /** `DELETE /datasources('{dataSourceName}')` — deletes a datasource. */
  dataSourcesDelete(dataSourceName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", DATASOURCE, { dataSourceName }, params, options);
  }

  /** `GET /datasources('{dataSourceName}')` — retrieves a datasource definition. */
  dataSourcesGet(dataSourceName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("GET", DATASOURCE, { dataSourceName }, params, options);
  }

  /** `PUT /datasources('{dataSourceName}')` — creates or replaces a datasource. */
  dataSourcesCreateOrUpdate(
    dataSourceName: string,
    body: Json,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PUT", DATASOURCE, { dataSourceName }, params, options, body);
  }

  /** `GET /indexers` — lists all indexers of the service. */
  indexersList(params: CommonParams = {}, options: RequestOptions = {}): Promise<ListResult> {
    return this.call<ListResult>("GET", INDEXERS, {}, params, options);
  }

  /** `POST /indexers` — creates an indexer. */
  indexersCreate(body: Json, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("POST", INDEXERS, {}, params, options, body);
  }

  /** `DELETE /indexers('{indexerName}')` — deletes an indexer. */
  indexersDelete(indexerName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", INDEXER, { indexerName }, params, options);
  }

  /** `GET /indexers('{indexerName}')` — retrieves an indexer definition. */
  indexersGet(indexerName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("GET", INDEXER, { indexerName }, params, options);
  }

  /** `PUT /indexers('{indexerName}')` — creates or replaces an indexer. */
  indexersCreateOrUpdate(
    indexerName: string,
    body: Json,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PUT", INDEXER, { indexerName }, params, options, body);
  }

  /** `POST /indexers('{indexerName}')/search.reset` — resets change tracking. */
  indexersReset(indexerName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", INDEXER_RESET, { indexerName }, params, options);
  }

  /** `POST /indexers('{indexerName}')/search.run` — runs an indexer on demand. */
  indexersRun(indexerName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", INDEXER_RUN, { indexerName }, params, options);
  }

  /** `GET /indexers('{indexerName}')/search.status` — indexer status and history. */
  indexersGetStatus(
    indexerName: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<IndexerExecutionInfo> {
    return this.call<IndexerExecutionInfo>("GET", INDEXER_STATUS, { indexerName }, params, options);
  }

  /** `GET /indexes` — lists all indexes of the service. */
  indexesList(params: CommonParams & { select?: string } = {}, options: RequestOptions = {}): Promise<ListResult> {
    return this.call<ListResult>("GET", INDEXES, {}, params, options);
  }

  /** `POST /indexes` — creates a search index. */
  indexesCreate(body: Json, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("POST", INDEXES, {}, params, options, body);
  }

  /** `DELETE /indexes('{indexName}')` — deletes an index and its documents. */
  indexesDelete(indexName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", INDEX, { indexName }, params, options);
  }

  /** `GET /indexes('{indexName}')` — retrieves an index definition. */
  indexesGet(indexName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("GET", INDEX, { indexName }, params, options);
  }

  /** `PUT /indexes('{indexName}')` — creates or replaces an index. */
  indexesCreateOrUpdate(
    indexName: string,
    body: Json,
    params: CommonParams & { allowIndexDowntime?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PUT", INDEX, { indexName }, params, options, body);
  }

  /** `POST /indexes('{indexName}')/search.analyze` — tests an analyzer. */
  indexesAnalyze(
    indexName: string,
    body: AnalyzeRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyzeResult> {
    return this.call<AnalyzeResult>("POST", INDEX_ANALYZE, { indexName }, params, options, body);
  }

  /** `GET /indexes('{indexName}')/search.stats` — index statistics. */
  indexesGetStatistics(
    indexName: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<IndexGetStatisticsResult> {
    return this.call<IndexGetStatisticsResult>("GET", INDEX_STATS, { indexName }, params, options);
  }

  /** `GET /servicestats` — service level counters and limits. */
  getServiceStatistics(params: CommonParams = {}, options: RequestOptions = {}): Promise<ServiceStatistics> {
    return this.call<ServiceStatistics>("GET", SERVICE_STATS, {}, params, options);
  }

  /** `GET /skillsets` — lists all skillsets of the service. */
  skillsetsList(params: CommonParams = {}, options: RequestOptions = {}): Promise<ListResult> {
    return this.call<ListResult>("GET", SKILLSETS, {}, params, options);
  }

  /** `POST /skillsets` — creates a skillset. */
  skillsetsCreate(body: Json, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("POST", SKILLSETS, {}, params, options, body);
  }

  /** `DELETE /skillsets('{skillsetName}')` — deletes a skillset. */
  skillsetsDelete(skillsetName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", SKILLSET, { skillsetName }, params, options);
  }

  /** `GET /skillsets('{skillsetName}')` — retrieves a skillset. */
  skillsetsGet(skillsetName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("GET", SKILLSET, { skillsetName }, params, options);
  }

  /** `PUT /skillsets('{skillsetName}')` — creates or replaces a skillset. */
  skillsetsCreateOrUpdate(
    skillsetName: string,
    body: Json,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PUT", SKILLSET, { skillsetName }, params, options, body);
  }

  /** `GET /synonymmaps` — lists all synonym maps of the service. */
  synonymMapsList(params: CommonParams = {}, options: RequestOptions = {}): Promise<ListResult> {
    return this.call<ListResult>("GET", SYNONYMMAPS, {}, params, options);
  }

  /** `POST /synonymmaps` — creates a synonym map. */
  synonymMapsCreate(body: Json, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("POST", SYNONYMMAPS, {}, params, options, body);
  }

  /** `DELETE /synonymmaps('{synonymMapName}')` — deletes a synonym map. */
  synonymMapsDelete(synonymMapName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", SYNONYMMAP, { synonymMapName }, params, options);
  }

  /** `GET /synonymmaps('{synonymMapName}')` — retrieves a synonym map. */
  synonymMapsGet(synonymMapName: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("GET", SYNONYMMAP, { synonymMapName }, params, options);
  }

  /** `PUT /synonymmaps('{synonymMapName}')` — creates or replaces a synonym map. */
  synonymMapsCreateOrUpdate(
    synonymMapName: string,
    body: Json,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PUT", SYNONYMMAP, { synonymMapName }, params, options, body);
  }

  private call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    params: CommonParams & { select?: string; allowIndexDowntime?: boolean },
    options: RequestOptions,
    body?: RequestBody
  ): Promise<T> {
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
      $select: params.select,
      allowIndexDowntime: params.allowIndexDowntime,
    };
    const headers: Record<string, string | undefined> = {
      "client-request-id": params.clientRequestId,
      "If-Match": params.ifMatch,
      "If-None-Match": params.ifNoneMatch,
      Prefer: params.prefer,
    };
    return this.request<T>(method, fillPath(template, pathParams), {
      query,
      headers,
      body,
      signal: options.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    options: {
      query: Record<string, QueryValue>;
      headers: Record<string, string | undefined>;
      body?: RequestBody;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);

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
        for (const [key, value] of Object.entries(options.headers)) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: options.body === undefined ? undefined : serializeBody(options.body),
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
