/**
 * Zero-dependency TypeScript SDK for the Opendatasoft Explore API v2
 * (`apisguru-apis-opendatasoft.com-2.1.0-swagger`).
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
  { method: "GET", path: "/", operationId: "getRoot" },
  { method: "GET", path: "/pages", operationId: "getPages" },
  { method: "GET", path: "/pages/{slug}", operationId: "getPage" },
  { method: "GET", path: "/{source}", operationId: "getSource" },
  { method: "GET", path: "/{source}/aggregates", operationId: "aggregateDatasets" },
  { method: "GET", path: "/{source}/datasets", operationId: "getDatasets" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}", operationId: "getDataset" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/aggregates", operationId: "aggregateRecords" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/attachments", operationId: "getDatasetAttachements" },
  {
    method: "GET",
    path: "/{source}/datasets/{dataset_id}/attachments/{attachment_id}",
    operationId: "downloadDatasetAttachement",
  },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/csv", operationId: "exportRecordsCSV" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/geojson", operationId: "exportRecordsGEOJSON" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/ical", operationId: "exportRecordsICAL" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/json", operationId: "exportRecordsJSON" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/ov2", operationId: "exportRecordsOV2" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/shp", operationId: "exportRecordsSHP" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/exports/xls", operationId: "exportRecordsXLS" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/facets", operationId: "getRecordsFacets" },
  { method: "PUT", path: "/{source}/datasets/{dataset_id}/feedback", operationId: "sendDatasetFeedback" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/files/{file_id}", operationId: "getDatasetFile" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/records", operationId: "getRecords" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/records/{record_id}", operationId: "getRecord" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/reuses", operationId: "getDatasetReuses" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/reuses/{reuse_id}", operationId: "getDatasetReuse" },
  { method: "GET", path: "/{source}/datasets/{dataset_id}/snapshots", operationId: "getDatasetSnapshots" },
  {
    method: "GET",
    path: "/{source}/datasets/{dataset_id}/snapshots/{snapshot_id}",
    operationId: "downloadDatasetSnapshot",
  },
  { method: "GET", path: "/{source}/exports/csv", operationId: "exportDatasetsCSV" },
  { method: "GET", path: "/{source}/exports/json", operationId: "exportDatasetsJson" },
  { method: "GET", path: "/{source}/exports/rdf", operationId: "exportDatasetsRDF" },
  { method: "GET", path: "/{source}/exports/rss", operationId: "exportDatasetsRSS" },
  { method: "GET", path: "/{source}/exports/ttl", operationId: "exportDatasetsTTL" },
  { method: "GET", path: "/{source}/exports/xls", operationId: "exportDatasetsXLS" },
  { method: "GET", path: "/{source}/facets", operationId: "getDatasetsFacets" },
  { method: "GET", path: "/{source}/metadata_templates", operationId: "getMetadataTemplatesTypes" },
  {
    method: "GET",
    path: "/{source}/metadata_templates/{metadata_template_type}",
    operationId: "getMetadataTemplatesType",
  },
  {
    method: "GET",
    path: "/{source}/metadata_templates/{metadata_template_type}/{metadata_template_name}",
    operationId: "getMetadataTemplate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a single query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string bag; array values are repeated (`explode=true` style). */
export type QueryParams = Readonly<Record<string, QueryValue | readonly string[]>>;

/** Path parameter bag matching the `{placeholder}` names of a path template. */
export type PathParams = Readonly<Record<string, string>>;

/** Free-form JSON object (metas, record fields, request bodies). */
export type JsonObject = Readonly<Record<string, unknown>>;

/** A hypermedia link returned by the API. */
export interface Link {
  readonly href?: string;
  readonly rel?: string;
}

/** Dataset metadata as returned by the catalog endpoints. */
export interface DatasetInfo {
  readonly dataset_id?: string;
  readonly metas?: JsonObject;
  readonly fields?: readonly JsonObject[];
  readonly features?: readonly string[];
  readonly attachments?: readonly JsonObject[];
  readonly data_visible?: boolean;
  readonly has_records?: boolean;
}

/** A single record of a dataset. */
export interface RecordEntry {
  readonly id?: string;
  readonly fields?: JsonObject;
  readonly size?: number;
  readonly timestamp?: string;
}

/** Body of `PUT /{source}/datasets/{dataset_id}/feedback`. */
export interface FeedbackPayload {
  readonly comment?: string;
  readonly newValues?: JsonObject;
  readonly recordid?: string;
  readonly schema?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://public.opendatasoft.com/api/v2`. */
  baseUrl?: string;
  /** API key sent as the `apikey` query parameter. */
  apiKey?: string;
  /** Basic-auth credentials, sent as an `Authorization` header. */
  basicAuth?: { readonly username: string; readonly password: string };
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://public.opendatasoft.com/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json")) {
    return JSON.parse(text);
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Opendatasoft Explore API v2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "..." });
 * const datasets = await client.getDatasets({ source: "catalog" }, { limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly basicAuth: ClientOptions["basicAuth"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, path: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = path[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return sanitizePathValue(name, value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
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
    if (this.apiKey !== undefined && !url.searchParams.has("apikey")) {
      url.searchParams.set("apikey", this.apiKey);
    }
    return url;
  }

  /** Perform a request against one endpoint path template. */
  async call<T = unknown>(
    method: string,
    template: string,
    path: PathParams = {},
    query: QueryParams = {},
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(template, path, query);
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
        if (this.basicAuth !== undefined) {
          const token = `${this.basicAuth.username}:${this.basicAuth.password}`;
          headers.set("Authorization", `Basic ${btoa(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";

        if (response.ok) {
          return parseBody(text, contentType) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parseBody(text, contentType)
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  // --- root & pages -----------------------------------------------------

  /** `GET /` — API entry point with links to catalog and opendatasoft sources. */
  getRoot(query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/", {}, query, options);
  }

  /** `GET /pages` — every page of this portal with its endpoint. */
  getPages(query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/pages", {}, query, options);
  }

  /** `GET /pages/{slug}` — metadata of a single page. */
  getPage(path: { slug: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/pages/{slug}", path, query, options);
  }

  // --- catalog ----------------------------------------------------------

  /** `GET /{source}` — entry points of a source (`catalog`, `opendatasoft`, `monitoring`). */
  getSource(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}", path, query, options);
  }

  /** `GET /{source}/aggregates` — catalog aggregation result. */
  aggregateDatasets(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/aggregates", path, query, options);
  }

  /** `GET /{source}/datasets` — paginated list of datasets. */
  getDatasets(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/datasets", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}` — endpoints and metadata of one dataset. */
  getDataset(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}", path, query, options);
  }

  /** `GET /{source}/exports/csv` — catalog export as CSV. */
  exportDatasetsCSV(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/exports/csv", path, query, options);
  }

  /** `GET /{source}/exports/json` — catalog export as JSON. */
  exportDatasetsJson(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/exports/json", path, query, options);
  }

  /** `GET /{source}/exports/rdf` — catalog export as RDF/XML. */
  exportDatasetsRDF(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/exports/rdf", path, query, options);
  }

  /** `GET /{source}/exports/rss` — catalog export as RSS. */
  exportDatasetsRSS(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/exports/rss", path, query, options);
  }

  /** `GET /{source}/exports/ttl` — catalog export as Turtle. */
  exportDatasetsTTL(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/exports/ttl", path, query, options);
  }

  /** `GET /{source}/exports/xls` — catalog export as XLS. */
  exportDatasetsXLS(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/exports/xls", path, query, options);
  }

  /** `GET /{source}/facets` — facet values enumeration for the catalog. */
  getDatasetsFacets(path: { source: string }, query: QueryParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/{source}/facets", path, query, options);
  }

  // --- metadata templates ----------------------------------------------

  /** `GET /{source}/metadata_templates` — available metadata template types. */
  getMetadataTemplatesTypes(
    path: { source: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/metadata_templates", path, query, options);
  }

  /** `GET /{source}/metadata_templates/{metadata_template_type}` — templates of one type. */
  getMetadataTemplatesType(
    path: { source: string; metadata_template_type: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/metadata_templates/{metadata_template_type}", path, query, options);
  }

  /** `GET /{source}/metadata_templates/{type}/{name}` — a single metadata template. */
  getMetadataTemplate(
    path: { source: string; metadata_template_type: string; metadata_template_name: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "GET",
      "/{source}/metadata_templates/{metadata_template_type}/{metadata_template_name}",
      path,
      query,
      options
    );
  }

  // --- dataset ----------------------------------------------------------

  /** `GET /{source}/datasets/{dataset_id}/aggregates` — record aggregation result. */
  aggregateRecords(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/aggregates", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/attachments` — list of attachments. */
  getDatasetAttachements(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/attachments", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/attachments/{attachment_id}` — download an attachment. */
  downloadDatasetAttachement(
    path: { source: string; dataset_id: string; attachment_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/attachments/{attachment_id}", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/csv` — dataset export as CSV. */
  exportRecordsCSV(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/csv", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/geojson` — dataset export as GeoJSON. */
  exportRecordsGEOJSON(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/geojson", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/ical` — dataset export as ICAL. */
  exportRecordsICAL(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/ical", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/json` — dataset export as JSON. */
  exportRecordsJSON(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/json", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/ov2` — dataset export as OV2. */
  exportRecordsOV2(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/ov2", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/shp` — dataset export as Esri shapefile. */
  exportRecordsSHP(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/shp", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/exports/xls` — dataset export as XLS. */
  exportRecordsXLS(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/exports/xls", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/facets` — facet values enumeration for records. */
  getRecordsFacets(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/facets", path, query, options);
  }

  /** `PUT /{source}/datasets/{dataset_id}/feedback` — create a feedback entry. */
  sendDatasetFeedback(
    path: { source: string; dataset_id: string },
    body: FeedbackPayload,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("PUT", "/{source}/datasets/{dataset_id}/feedback", path, {}, options, body);
  }

  /** `GET /{source}/datasets/{dataset_id}/files/{file_id}` — download a file (or its thumbnail). */
  getDatasetFile(
    path: { source: string; dataset_id: string; file_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/files/{file_id}", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/records` — search dataset records. */
  getRecords(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/records", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/records/{record_id}` — a single record. */
  getRecord(
    path: { source: string; dataset_id: string; record_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<RecordEntry> {
    return this.call<RecordEntry>("GET", "/{source}/datasets/{dataset_id}/records/{record_id}", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/reuses` — reuses of a dataset. */
  getDatasetReuses(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/reuses", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/reuses/{reuse_id}` — a single reuse. */
  getDatasetReuse(
    path: { source: string; dataset_id: string; reuse_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/reuses/{reuse_id}", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/snapshots` — snapshots of a dataset. */
  getDatasetSnapshots(
    path: { source: string; dataset_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/snapshots", path, query, options);
  }

  /** `GET /{source}/datasets/{dataset_id}/snapshots/{snapshot_id}` — download a snapshot as CSV. */
  downloadDatasetSnapshot(
    path: { source: string; dataset_id: string; snapshot_id: string },
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/{source}/datasets/{dataset_id}/snapshots/{snapshot_id}", path, query, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
