/**
 * Zero-dependency TypeScript SDK for the DoubleClick Bid Manager API
 * (`apisguru-apis-googleapis.com-doubleclickbidmanager-v1.1-openapi`).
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
  { method: "GET", path: "/queries", operationId: "doubleclickbidmanager.queries.listqueries" },
  { method: "GET", path: "/queries/{queryId}/reports", operationId: "doubleclickbidmanager.reports.listreports" },
  { method: "POST", path: "/query", operationId: "doubleclickbidmanager.queries.createquery" },
  { method: "DELETE", path: "/query/{queryId}", operationId: "doubleclickbidmanager.queries.deletequery" },
  { method: "GET", path: "/query/{queryId}", operationId: "doubleclickbidmanager.queries.getquery" },
  { method: "POST", path: "/query/{queryId}", operationId: "doubleclickbidmanager.queries.runquery" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = { [key: string]: unknown };

/** Metadata describing how often a query runs. */
export interface QuerySchedule {
  endTimeMs?: string;
  frequency?: string;
  nextRunMinuteOfDay?: number;
  nextRunTimezoneCode?: string;
  startTimeMs?: string;
}

/** Metadata of a query. */
export interface QueryMetadata {
  dataRange?: string;
  format?: string;
  googleCloudStoragePathForLatestReport?: string;
  googleDrivePathForLatestReport?: string;
  latestReportRunTimeMs?: string;
  locale?: string;
  reportCount?: number;
  running?: boolean;
  sendNotification?: boolean;
  shareEmailAddress?: string[];
  title?: string;
}

/** Options that contain path filters and custom channel groupings. */
export interface PathQueryOptions {
  channelGrouping?: JsonObject;
  pathFilters?: JsonObject[];
}

/** Additional query options. */
export interface Options {
  includeOnlyTargetedUserLists?: boolean;
  pathQueryOptions?: PathQueryOptions;
}

/** A filter used to match traffic data in a report. */
export interface FilterPair {
  type?: string;
  value?: string;
}

/** Parameters of a query or report. */
export interface Parameters {
  filters?: FilterPair[];
  groupBys?: string[];
  includeInviteData?: boolean;
  metrics?: string[];
  options?: Options;
  type?: string;
}

/** A stored query. */
export interface Query {
  kind?: string;
  metadata?: QueryMetadata;
  params?: Parameters;
  queryId?: string;
  reportDataEndTimeMs?: string;
  reportDataStartTimeMs?: string;
  schedule?: QuerySchedule;
  timezoneCode?: string;
}

/** Response of `GET /queries`. */
export interface ListQueriesResponse {
  kind?: string;
  nextPageToken?: string;
  queries?: Query[];
}

/** Key used to identify a report. */
export interface ReportKey {
  queryId?: string;
  reportId?: string;
}

/** An explanation of a report failure. */
export interface ReportFailure {
  errorCode?: string;
}

/** Report status. */
export interface ReportStatus {
  failure?: ReportFailure;
  finishTimeMs?: string;
  format?: string;
  state?: string;
}

/** Report metadata. */
export interface ReportMetadata {
  googleCloudStoragePath?: string;
  reportDataEndTimeMs?: string;
  reportDataStartTimeMs?: string;
  status?: ReportStatus;
}

/** A stored report. */
export interface Report {
  key?: ReportKey;
  metadata?: ReportMetadata;
  params?: Parameters;
}

/** Response of `GET /queries/{queryId}/reports`. */
export interface ListReportsResponse {
  kind?: string;
  nextPageToken?: string;
  reports?: Report[];
}

/** Request body of `POST /query/{queryId}`. */
export interface RunQueryRequest {
  dataRange?: string;
  reportDataEndTimeMs?: string;
  reportDataStartTimeMs?: string;
  timezoneCode?: string;
}

/** Google common query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format ("1" or "2"). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response ("json", "media" or "proto"). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket identifier. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadProtocol?: string;
  /** Legacy upload type for media ("media" or "multipart"). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent in the `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Per-call Google common query parameters. */
export interface CallOptions extends RequestOptions {
  query?: GoogleQueryParams;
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

const DEFAULT_BASE_URL = "https://doubleclickbidmanager.googleapis.com/doubleclickbidmanager/v1.1";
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

function commonQuery(common: GoogleQueryParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (common) {
    out["$.xgafv"] = common.xgafv;
    out.access_token = common.accessToken;
    out.alt = common.alt;
    out.callback = common.callback;
    out.fields = common.fields;
    out.key = common.key;
    out.oauth_token = common.oauthToken;
    out.prettyPrint = common.prettyPrint;
    out.quotaUser = common.quotaUser;
    out.upload_protocol = common.uploadProtocol;
    out.uploadType = common.uploadType;
  }
  if (out.key === undefined) {
    out.key = apiKey;
  }
  return out;
}

/**
 * Typed client for the DoubleClick Bid Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const { queries } = await client.listQueries({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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

  /** `GET /queries` — retrieves stored queries. */
  async listQueries(
    params: { pageSize?: number; pageToken?: string } = {},
    options: CallOptions = {}
  ): Promise<ListQueriesResponse> {
    const query = commonQuery(options.query, this.apiKey);
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<ListQueriesResponse>("GET", "/queries", query, undefined, options);
  }

  /** `GET /queries/{queryId}/reports` — retrieves the stored reports of a query. */
  async listReports(
    queryId: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: CallOptions = {}
  ): Promise<ListReportsResponse> {
    const query = commonQuery(options.query, this.apiKey);
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return this.request<ListReportsResponse>(
      "GET",
      `/queries/${encodeURIComponent(queryId)}/reports`,
      query,
      undefined,
      options
    );
  }

  /** `POST /query` — creates a query. */
  async createQuery(
    body: Query,
    params: { asynchronous?: boolean } = {},
    options: CallOptions = {}
  ): Promise<Query> {
    const query = commonQuery(options.query, this.apiKey);
    query.asynchronous = params.asynchronous;
    return this.request<Query>("POST", "/query", query, body, options);
  }

  /** `DELETE /query/{queryId}` — deletes a stored query and its reports. */
  async deleteQuery(queryId: string, options: CallOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/query/${encodeURIComponent(queryId)}`,
      commonQuery(options.query, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /query/{queryId}` — retrieves a stored query. */
  async getQuery(queryId: string, options: CallOptions = {}): Promise<Query> {
    return this.request<Query>(
      "GET",
      `/query/${encodeURIComponent(queryId)}`,
      commonQuery(options.query, this.apiKey),
      undefined,
      options
    );
  }

  /** `POST /query/{queryId}` — runs a stored query to generate a report. */
  async runQuery(
    queryId: string,
    body: RunQueryRequest = {},
    params: { asynchronous?: boolean } = {},
    options: CallOptions = {}
  ): Promise<void> {
    const query = commonQuery(options.query, this.apiKey);
    query.asynchronous = params.asynchronous;
    await this.request<unknown>("POST", `/query/${encodeURIComponent(queryId)}`, query, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
