/**
 * Zero-dependency TypeScript SDK for the Google Cloud Logging API v2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares every operation with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-logging-v2-openapi.json`.
 */
import type {
  CancelOperationRequest,
  CopyLogEntriesRequest,
  Empty,
  JsonMap,
  ListBucketsResponse,
  ListExclusionsResponse,
  ListLinksResponse,
  ListLocationsResponse,
  ListLogEntriesRequest,
  ListLogEntriesResponse,
  ListLogMetricsResponse,
  ListLogsResponse,
  ListMonitoredResourceDescriptorsResponse,
  ListOperationsResponse,
  ListRecentQueriesResponse,
  ListSavedQueriesResponse,
  ListSinksResponse,
  ListViewsResponse,
  Location,
  LogBucket,
  LogEntry,
  LogExclusion,
  LogMetric,
  LogSink,
  LogView,
  Operation,
  SavedQuery,
  Settings,
  TailLogEntriesRequest,
  TailLogEntriesResponse,
  UndeleteBucketRequest,
  WriteLogEntriesRequest,
  WriteLogEntriesResponse,
  CmekSettings,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A query parameter value: scalars, repeated values, or nothing. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | undefined;

/** The query parameter bag passed to {@link LoggingClient.request}. */
export type QueryValues = Record<string, QueryValue>;

/** Common Google API query parameters accepted by every operation. */
export type GoogleQuery = {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
} & QueryValues;

/** Paging query parameters shared by list operations. */
export type PageQuery = GoogleQuery & { pageSize?: number; pageToken?: string };

/** Minimal fetch signature accepted by the client (Bun extends it with helpers). */
export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** Configuration for {@link LoggingClient}. */
export interface LoggingClientOptions {
  /** API root, defaults to `https://logging.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: QueryValues;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class LoggingApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LoggingApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://logging.googleapis.com";

function assertNoControlChars(value: string, what: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Refusing to use a ${what} containing CR, LF or NUL`);
  }
  return value;
}

/** Percent-encodes a resource name while preserving its `/` hierarchy. */
function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  assertNoControlChars(raw, "path parameter");
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting inputs
 * that could escape the configured origin (SSRF / path traversal).
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string>, query?: QueryValues): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourceName(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Logging API v2. */
export class LoggingClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: FetchLike;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: LoggingClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const retryable = err instanceof LoggingApiError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) throw err;
        const hinted = err instanceof LoggingApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertNoControlChars(value, "header value"));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, assertNoControlChars(value, "header value"));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) headers.set("Authorization", assertNoControlChars(`Bearer ${bearer}`, "token"));
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const error = new LoggingApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- entries ------------------------------------------------------------

  /** `POST /v2/entries:copy` - Copies log entries from a bucket to Cloud Storage. */
  copyEntries(body: CopyLogEntriesRequest, query?: GoogleQuery): Promise<Operation> {
    return this.request<Operation>("POST", "/v2/entries:copy", { body, query });
  }

  /** `POST /v2/entries:list` - Lists log entries. */
  listEntries(body: ListLogEntriesRequest, query?: GoogleQuery): Promise<ListLogEntriesResponse> {
    return this.request<ListLogEntriesResponse>("POST", "/v2/entries:list", { body, query });
  }

  /** `POST /v2/entries:tail` - Streams log entries as they are received. */
  tailEntries(body: TailLogEntriesRequest, query?: GoogleQuery): Promise<TailLogEntriesResponse> {
    return this.request<TailLogEntriesResponse>("POST", "/v2/entries:tail", { body, query });
  }

  /** `POST /v2/entries:write` - Writes log entries. */
  writeEntries(body: WriteLogEntriesRequest, query?: GoogleQuery): Promise<WriteLogEntriesResponse> {
    return this.request<WriteLogEntriesResponse>("POST", "/v2/entries:write", { body, query });
  }

  // ---- monitored resource descriptors ------------------------------------

  /** `GET /v2/monitoredResourceDescriptors` - Lists monitored resource types. */
  listMonitoredResourceDescriptors(query?: PageQuery): Promise<ListMonitoredResourceDescriptorsResponse> {
    return this.request<ListMonitoredResourceDescriptorsResponse>("GET", "/v2/monitoredResourceDescriptors", { query });
  }

  // ---- logs ---------------------------------------------------------------

  /** `DELETE /v2/{logName}` - Deletes all entries in a log. */
  deleteLog(logName: string, query?: GoogleQuery): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v2/{logName}", { pathParams: { logName }, query });
  }

  /** `GET /v2/{parent}/logs` - Lists the logs in a resource. */
  listLogs(parent: string, query?: PageQuery & { resourceNames?: readonly string[] }): Promise<ListLogsResponse> {
    return this.request<ListLogsResponse>("GET", "/v2/{parent}/logs", { pathParams: { parent }, query });
  }

  // ---- metrics ------------------------------------------------------------

  /** `DELETE /v2/{metricName}` - Deletes a logs-based metric. */
  deleteMetric(metricName: string, query?: GoogleQuery): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v2/{metricName}", { pathParams: { metricName }, query });
  }

  /** `GET /v2/{metricName}` - Gets a logs-based metric. */
  getMetric(metricName: string, query?: GoogleQuery): Promise<LogMetric> {
    return this.request<LogMetric>("GET", "/v2/{metricName}", { pathParams: { metricName }, query });
  }

  /** `PUT /v2/{metricName}` - Creates or updates a logs-based metric. */
  updateMetric(metricName: string, body: LogMetric, query?: GoogleQuery): Promise<LogMetric> {
    return this.request<LogMetric>("PUT", "/v2/{metricName}", { pathParams: { metricName }, body, query });
  }

  /** `GET /v2/{parent}/metrics` - Lists logs-based metrics. */
  listMetrics(parent: string, query?: PageQuery): Promise<ListLogMetricsResponse> {
    return this.request<ListLogMetricsResponse>("GET", "/v2/{parent}/metrics", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/metrics` - Creates a logs-based metric. */
  createMetric(parent: string, body: LogMetric, query?: GoogleQuery): Promise<LogMetric> {
    return this.request<LogMetric>("POST", "/v2/{parent}/metrics", { pathParams: { parent }, body, query });
  }

  // ---- saved queries, operations, views, settings -------------------------

  /** `DELETE /v2/{name}` - Deletes a saved query. */
  deleteSavedQuery(name: string, query?: GoogleQuery): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v2/{name}", { pathParams: { name }, query });
  }

  /** `GET /v2/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, query?: GoogleQuery): Promise<Operation> {
    return this.request<Operation>("GET", "/v2/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v2/{name}` - Updates a view on a log bucket. */
  updateView(name: string, body: LogView, query?: GoogleQuery & { updateMask?: string }): Promise<LogView> {
    return this.request<LogView>("PATCH", "/v2/{name}", { pathParams: { name }, body, query });
  }

  /** `GET /v2/{name}/cmekSettings` - Gets the CMEK settings for a resource. */
  getCmekSettings(name: string, query?: GoogleQuery): Promise<CmekSettings> {
    return this.request<CmekSettings>("GET", "/v2/{name}/cmekSettings", { pathParams: { name }, query });
  }

  /** `PATCH /v2/{name}/cmekSettings` - Updates the CMEK settings for a resource. */
  updateCmekSettings(name: string, body: CmekSettings, query?: GoogleQuery & { updateMask?: string }): Promise<CmekSettings> {
    return this.request<CmekSettings>("PATCH", "/v2/{name}/cmekSettings", { pathParams: { name }, body, query });
  }

  /** `GET /v2/{name}/locations` - Lists the supported locations. */
  listLocations(name: string, query?: PageQuery & { filter?: string }): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v2/{name}/locations", { pathParams: { name }, query });
  }

  /** `GET /v2/{name}/operations` - Lists operations on a resource. */
  listOperations(name: string, query?: PageQuery & { filter?: string }): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v2/{name}/operations", { pathParams: { name }, query });
  }

  /** `GET /v2/{name}/settings` - Gets the settings for a resource. */
  getSettings(name: string, query?: GoogleQuery): Promise<Settings> {
    return this.request<Settings>("GET", "/v2/{name}/settings", { pathParams: { name }, query });
  }

  /** `PATCH /v2/{name}/settings` - Updates the settings for a resource. */
  updateSettings(name: string, body: Settings, query?: GoogleQuery & { updateMask?: string }): Promise<Settings> {
    return this.request<Settings>("PATCH", "/v2/{name}/settings", { pathParams: { name }, body, query });
  }

  /** `POST /v2/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest, query?: GoogleQuery): Promise<Empty> {
    return this.request<Empty>("POST", "/v2/{name}:cancel", { pathParams: { name }, body, query });
  }

  /** `POST /v2/{name}:undelete` - Undeletes a log bucket within the grace period. */
  undeleteBucket(name: string, body: UndeleteBucketRequest, query?: GoogleQuery): Promise<Empty> {
    return this.request<Empty>("POST", "/v2/{name}:undelete", { pathParams: { name }, body, query });
  }

  /** `POST /v2/{name}:updateAsync` - Updates a log bucket asynchronously. */
  updateBucketAsync(name: string, body: LogBucket, query?: GoogleQuery & { updateMask?: string }): Promise<Operation> {
    return this.request<Operation>("POST", "/v2/{name}:updateAsync", { pathParams: { name }, body, query });
  }

  // ---- buckets ------------------------------------------------------------

  /** `GET /v2/{parent}/buckets` - Lists log buckets. */
  listBuckets(parent: string, query?: PageQuery): Promise<ListBucketsResponse> {
    return this.request<ListBucketsResponse>("GET", "/v2/{parent}/buckets", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/buckets` - Creates a log bucket. */
  createBucket(parent: string, body: LogBucket, query?: GoogleQuery & { bucketId?: string }): Promise<LogBucket> {
    return this.request<LogBucket>("POST", "/v2/{parent}/buckets", { pathParams: { parent }, body, query });
  }

  /** `POST /v2/{parent}/buckets:createAsync` - Creates a log bucket asynchronously. */
  createBucketAsync(parent: string, body: LogBucket, query?: GoogleQuery & { bucketId?: string }): Promise<Operation> {
    return this.request<Operation>("POST", "/v2/{parent}/buckets:createAsync", { pathParams: { parent }, body, query });
  }

  /** `GET /v2/{parent}/views` - Lists views on a log bucket. */
  listViews(parent: string, query?: PageQuery): Promise<ListViewsResponse> {
    return this.request<ListViewsResponse>("GET", "/v2/{parent}/views", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/views` - Creates a view over log entries in a bucket. */
  createView(parent: string, body: LogView, query?: GoogleQuery & { viewId?: string }): Promise<LogView> {
    return this.request<LogView>("POST", "/v2/{parent}/views", { pathParams: { parent }, body, query });
  }

  /** `GET /v2/{parent}/links` - Lists links on a bucket. */
  listLinks(parent: string, query?: PageQuery): Promise<ListLinksResponse> {
    return this.request<ListLinksResponse>("GET", "/v2/{parent}/links", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/links` - Creates a linked BigQuery dataset for a bucket. */
  createLink(parent: string, body: JsonMap, query?: GoogleQuery & { linkId?: string }): Promise<Operation> {
    return this.request<Operation>("POST", "/v2/{parent}/links", { pathParams: { parent }, body, query });
  }

  // ---- exclusions ---------------------------------------------------------

  /** `GET /v2/{parent}/exclusions` - Lists the exclusions on the _Default sink. */
  listExclusions(parent: string, query?: PageQuery): Promise<ListExclusionsResponse> {
    return this.request<ListExclusionsResponse>("GET", "/v2/{parent}/exclusions", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/exclusions` - Creates a new exclusion. */
  createExclusion(parent: string, body: LogExclusion, query?: GoogleQuery): Promise<LogExclusion> {
    return this.request<LogExclusion>("POST", "/v2/{parent}/exclusions", { pathParams: { parent }, body, query });
  }

  // ---- recent queries -----------------------------------------------------

  /** `GET /v2/{parent}/recentQueries` - Lists recent queries by the caller. */
  listRecentQueries(parent: string, query?: PageQuery): Promise<ListRecentQueriesResponse> {
    return this.request<ListRecentQueriesResponse>("GET", "/v2/{parent}/recentQueries", { pathParams: { parent }, query });
  }

  // ---- saved queries ------------------------------------------------------

  /** `GET /v2/{parent}/savedQueries` - Lists saved queries created by the caller. */
  listSavedQueries(parent: string, query?: PageQuery): Promise<ListSavedQueriesResponse> {
    return this.request<ListSavedQueriesResponse>("GET", "/v2/{parent}/savedQueries", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/savedQueries` - Creates a saved query. */
  createSavedQuery(parent: string, body: SavedQuery, query?: GoogleQuery & { savedQueryId?: string }): Promise<SavedQuery> {
    return this.request<SavedQuery>("POST", "/v2/{parent}/savedQueries", { pathParams: { parent }, body, query });
  }

  // ---- sinks --------------------------------------------------------------

  /** `GET /v2/{parent}/sinks` - Lists sinks. */
  listSinks(parent: string, query?: PageQuery): Promise<ListSinksResponse> {
    return this.request<ListSinksResponse>("GET", "/v2/{parent}/sinks", { pathParams: { parent }, query });
  }

  /** `POST /v2/{parent}/sinks` - Creates a sink that exports log entries. */
  createSink(
    parent: string,
    body: LogSink,
    query?: GoogleQuery & { uniqueWriterIdentity?: boolean; customWriterIdentity?: string }
  ): Promise<LogSink> {
    return this.request<LogSink>("POST", "/v2/{parent}/sinks", { pathParams: { parent }, body, query });
  }

  /** `DELETE /v2/{sinkName}` - Deletes a sink. */
  deleteSink(sinkName: string, query?: GoogleQuery): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v2/{sinkName}", { pathParams: { sinkName }, query });
  }

  /** `GET /v2/{sinkName}` - Gets a sink. */
  getSink(sinkName: string, query?: GoogleQuery): Promise<LogSink> {
    return this.request<LogSink>("GET", "/v2/{sinkName}", { pathParams: { sinkName }, query });
  }

  /** `PATCH /v2/{sinkName}` - Updates the destination/filter of a sink. */
  patchSink(
    sinkName: string,
    body: LogSink,
    query?: GoogleQuery & { uniqueWriterIdentity?: boolean; customWriterIdentity?: string; updateMask?: string }
  ): Promise<LogSink> {
    return this.request<LogSink>("PATCH", "/v2/{sinkName}", { pathParams: { sinkName }, body, query });
  }

  /** `PUT /v2/{sinkName}` - Replaces the destination/filter of a sink. */
  updateSink(
    sinkName: string,
    body: LogSink,
    query?: GoogleQuery & { uniqueWriterIdentity?: boolean; customWriterIdentity?: string; updateMask?: string }
  ): Promise<LogSink> {
    return this.request<LogSink>("PUT", "/v2/{sinkName}", { pathParams: { sinkName }, body, query });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * Exactly one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v2/entries:copy", operationId: "logging.entries.copy" },
  { method: "POST", path: "/v2/entries:list", operationId: "logging.entries.list" },
  { method: "POST", path: "/v2/entries:tail", operationId: "logging.entries.tail" },
  { method: "POST", path: "/v2/entries:write", operationId: "logging.entries.write" },
  { method: "GET", path: "/v2/monitoredResourceDescriptors", operationId: "logging.monitoredResourceDescriptors.list" },
  { method: "DELETE", path: "/v2/{logName}", operationId: "logging.projects.logs.delete" },
  { method: "DELETE", path: "/v2/{metricName}", operationId: "logging.projects.metrics.delete" },
  { method: "GET", path: "/v2/{metricName}", operationId: "logging.projects.metrics.get" },
  { method: "PUT", path: "/v2/{metricName}", operationId: "logging.projects.metrics.update" },
  { method: "DELETE", path: "/v2/{name}", operationId: "logging.projects.locations.savedQueries.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "logging.projects.locations.operations.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "logging.projects.locations.buckets.views.patch" },
  { method: "GET", path: "/v2/{name}/cmekSettings", operationId: "logging.getCmekSettings" },
  { method: "PATCH", path: "/v2/{name}/cmekSettings", operationId: "logging.updateCmekSettings" },
  { method: "GET", path: "/v2/{name}/locations", operationId: "logging.projects.locations.list" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "logging.projects.locations.operations.list" },
  { method: "GET", path: "/v2/{name}/settings", operationId: "logging.getSettings" },
  { method: "PATCH", path: "/v2/{name}/settings", operationId: "logging.updateSettings" },
  { method: "POST", path: "/v2/{name}:cancel", operationId: "logging.projects.locations.operations.cancel" },
  { method: "POST", path: "/v2/{name}:undelete", operationId: "logging.projects.locations.buckets.undelete" },
  { method: "POST", path: "/v2/{name}:updateAsync", operationId: "logging.projects.locations.buckets.updateAsync" },
  { method: "GET", path: "/v2/{parent}/buckets", operationId: "logging.projects.locations.buckets.list" },
  { method: "POST", path: "/v2/{parent}/buckets", operationId: "logging.projects.locations.buckets.create" },
  { method: "POST", path: "/v2/{parent}/buckets:createAsync", operationId: "logging.projects.locations.buckets.createAsync" },
  { method: "GET", path: "/v2/{parent}/exclusions", operationId: "logging.projects.exclusions.list" },
  { method: "POST", path: "/v2/{parent}/exclusions", operationId: "logging.projects.exclusions.create" },
  { method: "GET", path: "/v2/{parent}/links", operationId: "logging.projects.locations.buckets.links.list" },
  { method: "POST", path: "/v2/{parent}/links", operationId: "logging.projects.locations.buckets.links.create" },
  { method: "GET", path: "/v2/{parent}/logs", operationId: "logging.projects.logs.list" },
  { method: "GET", path: "/v2/{parent}/metrics", operationId: "logging.projects.metrics.list" },
  { method: "POST", path: "/v2/{parent}/metrics", operationId: "logging.projects.metrics.create" },
  { method: "GET", path: "/v2/{parent}/recentQueries", operationId: "logging.projects.locations.recentQueries.list" },
  { method: "GET", path: "/v2/{parent}/savedQueries", operationId: "logging.projects.locations.savedQueries.list" },
  { method: "POST", path: "/v2/{parent}/savedQueries", operationId: "logging.projects.locations.savedQueries.create" },
  { method: "GET", path: "/v2/{parent}/sinks", operationId: "logging.sinks.list" },
  { method: "POST", path: "/v2/{parent}/sinks", operationId: "logging.sinks.create" },
  { method: "GET", path: "/v2/{parent}/views", operationId: "logging.projects.locations.buckets.views.list" },
  { method: "POST", path: "/v2/{parent}/views", operationId: "logging.projects.locations.buckets.views.create" },
  { method: "DELETE", path: "/v2/{sinkName}", operationId: "logging.sinks.delete" },
  { method: "GET", path: "/v2/{sinkName}", operationId: "logging.sinks.get" },
  { method: "PATCH", path: "/v2/{sinkName}", operationId: "logging.projects.sinks.patch" },
  { method: "PUT", path: "/v2/{sinkName}", operationId: "logging.sinks.update" },
];

/** Log entry helpers for the two most common write shapes. */
export const entries = {
  /** Builds a text-payload log entry. */
  text(logName: string, textPayload: string, extra: Partial<LogEntry> = {}): LogEntry {
    return { logName, textPayload, ...extra };
  },
  /** Builds a structured (JSON payload) log entry. */
  json(logName: string, jsonPayload: JsonMap, extra: Partial<LogEntry> = {}): LogEntry {
    return { logName, jsonPayload, ...extra };
  },
};

/** Re-exported location type for callers that only import the client. */
export type { Location };
