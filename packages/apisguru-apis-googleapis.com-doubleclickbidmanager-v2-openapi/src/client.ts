/**
 * Zero-dependency TypeScript SDK for the DoubleClick Bid Manager API v2
 * (`apisguru-apis-googleapis.com-doubleclickbidmanager-v2-openapi`).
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
  { method: "GET", path: "/queries", operationId: "doubleclickbidmanager.queries.list" },
  { method: "POST", path: "/queries", operationId: "doubleclickbidmanager.queries.create" },
  { method: "DELETE", path: "/queries/{queryId}", operationId: "doubleclickbidmanager.queries.delete" },
  { method: "GET", path: "/queries/{queryId}", operationId: "doubleclickbidmanager.queries.get" },
  {
    method: "GET",
    path: "/queries/{queryId}/reports",
    operationId: "doubleclickbidmanager.queries.reports.list",
  },
  {
    method: "GET",
    path: "/queries/{queryId}/reports/{reportId}",
    operationId: "doubleclickbidmanager.queries.reports.get",
  },
  { method: "POST", path: "/queries/{queryId}:run", operationId: "doubleclickbidmanager.queries.run" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Represents a whole or partial calendar date. */
export interface CalendarDate {
  readonly day?: number;
  readonly month?: number;
  readonly year?: number;
}

/** Report data range. */
export type DataRangeName =
  | "RANGE_UNSPECIFIED"
  | "CUSTOM_DATES"
  | "CURRENT_DAY"
  | "PREVIOUS_DAY"
  | "WEEK_TO_DATE"
  | "MONTH_TO_DATE"
  | "QUARTER_TO_DATE"
  | "YEAR_TO_DATE"
  | "PREVIOUS_WEEK"
  | "PREVIOUS_MONTH"
  | "PREVIOUS_QUARTER"
  | "PREVIOUS_YEAR"
  | "LAST_7_DAYS"
  | "LAST_30_DAYS"
  | "LAST_90_DAYS"
  | "LAST_365_DAYS"
  | "ALL_TIME"
  | "LAST_14_DAYS"
  | "LAST_60_DAYS";

/** Report data range. */
export interface DataRange {
  readonly range?: DataRangeName;
  readonly customStartDate?: CalendarDate;
  readonly customEndDate?: CalendarDate;
}

/** Filter used to match traffic data in a report. */
export interface FilterPair {
  readonly type?: string;
  readonly value?: string;
}

/** Dimension filter on path events. */
export interface PathQueryOptionsFilter {
  readonly filter?: string;
  readonly match?: "UNKNOWN" | "EXACT" | "PARTIAL" | "BEGINS_WITH" | "WILDCARD_EXPRESSION";
  readonly values?: readonly string[];
}

/** Defines the type of filter applied to the path. */
export interface EventFilter {
  readonly dimensionFilter?: PathQueryOptionsFilter;
}

/** OR-combined set of event filters. */
export interface DisjunctiveMatchStatement {
  readonly eventFilters?: readonly EventFilter[];
}

/** A named boolean rule over path events. */
export interface Rule {
  readonly name?: string;
  readonly disjunctiveMatchStatements?: readonly DisjunctiveMatchStatement[];
}

/** Channel grouping used to categorise path events. */
export interface ChannelGrouping {
  readonly name?: string;
  readonly fallbackName?: string;
  readonly rules?: readonly Rule[];
}

/** Path filter for a report. */
export interface PathFilter {
  readonly eventFilters?: readonly EventFilter[];
  readonly pathMatchPosition?: "PATH_MATCH_POSITION_UNSPECIFIED" | "ANY" | "FIRST" | "LAST";
}

/** Path query options for report options. */
export interface PathQueryOptions {
  readonly channelGrouping?: ChannelGrouping;
  readonly pathFilters?: readonly PathFilter[];
}

/** Additional query options. */
export interface QueryOptions {
  readonly includeOnlyTargetedUserLists?: boolean;
  readonly pathQueryOptions?: PathQueryOptions;
}

/** Parameters of a query or report. */
export interface Parameters {
  readonly type?:
    | "REPORT_TYPE_UNSPECIFIED"
    | "STANDARD"
    | "INVENTORY_AVAILABILITY"
    | "AUDIENCE_COMPOSITION"
    | "FLOODLIGHT"
    | "YOUTUBE"
    | "GRP"
    | "YOUTUBE_PROGRAMMATIC_GUARANTEED"
    | "REACH"
    | "UNIQUE_REACH_AUDIENCE"
    | "FULL_PATH"
    | "PATH_ATTRIBUTION";
  readonly groupBys?: readonly string[];
  readonly filters?: readonly FilterPair[];
  readonly metrics?: readonly string[];
  readonly options?: QueryOptions;
}

/** Query metadata. */
export interface QueryMetadata {
  readonly title?: string;
  readonly dataRange?: DataRange;
  readonly format?: "FORMAT_UNSPECIFIED" | "CSV" | "XLSX";
  readonly sendNotification?: boolean;
  readonly shareEmailAddress?: readonly string[];
}

/** Information on when and how frequently to run a query. */
export interface QuerySchedule {
  readonly endDate?: CalendarDate;
  readonly frequency?:
    | "FREQUENCY_UNSPECIFIED"
    | "ONE_TIME"
    | "DAILY"
    | "WEEKLY"
    | "SEMI_MONTHLY"
    | "MONTHLY"
    | "QUARTERLY"
    | "YEARLY";
  readonly nextRunTimezoneCode?: string;
  readonly startDate?: CalendarDate;
}

/** Represents a query. */
export interface Query {
  readonly queryId?: string;
  readonly metadata?: QueryMetadata;
  readonly params?: Parameters;
  readonly schedule?: QuerySchedule;
}

/** Key used to identify a report. */
export interface ReportKey {
  readonly queryId?: string;
  readonly reportId?: string;
}

/** Report status. */
export interface ReportStatus {
  readonly finishTime?: string;
  readonly format?: "FORMAT_UNSPECIFIED" | "CSV" | "XLSX";
  readonly state?: "STATE_UNSPECIFIED" | "QUEUED" | "RUNNING" | "DONE" | "FAILED";
}

/** Report metadata. */
export interface ReportMetadata {
  readonly googleCloudStoragePath?: string;
  readonly reportDataEndDate?: CalendarDate;
  readonly reportDataStartDate?: CalendarDate;
  readonly status?: ReportStatus;
}

/** Represents a report. */
export interface Report {
  readonly key?: ReportKey;
  readonly metadata?: ReportMetadata;
  readonly params?: Parameters;
}

/** Response listing queries. */
export interface ListQueriesResponse {
  readonly nextPageToken?: string;
  readonly queries?: readonly Query[];
}

/** Response listing reports. */
export interface ListReportsResponse {
  readonly nextPageToken?: string;
  readonly reports?: readonly Report[];
}

/** Request to run a stored query to generate a report. */
export interface RunQueryRequest {
  readonly dataRange?: DataRange;
}

/** Google API system query parameters shared by every operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string assigned to a user, max 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
}

/** Paging parameters for `GET /queries`. */
export interface ListQueriesParams extends CommonParams {
  /** Field used to order results, e.g. `metadata.title desc`. */
  orderBy?: string;
  /** Maximum number of results per page (1-100). */
  pageSize?: number;
  /** Page token from a previous list call. */
  pageToken?: string;
}

/** Paging parameters for `GET /queries/{queryId}/reports`. */
export interface ListReportsParams extends CommonParams {
  /** Field used to order results, e.g. `key.reportId desc`. */
  orderBy?: string;
  /** Maximum number of results per page (1-100). */
  pageSize?: number;
  /** Page token from a previous list call. */
  pageToken?: string;
}

/** Parameters for `POST /queries/{queryId}:run`. */
export interface RunQueryParams extends CommonParams {
  /** Whether the query should be run synchronously. */
  synchronous?: boolean;
}

/** Values substituted into `{placeholder}` path templates. */
export type PathParams = Record<string, string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as the `access_token` query parameter. */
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

const DEFAULT_BASE_URL = "https://doubleclickbidmanager.googleapis.com/v2";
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

function commonQuery(params: CommonParams | undefined, apiKey: string | undefined, token: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (!params) {
    query.key = apiKey;
    query.access_token = token;
    return query;
  }
  query["$.xgafv"] = params.xgafv;
  query.access_token = params.accessToken ?? token;
  query.alt = params.alt;
  query.callback = params.callback;
  query.fields = params.fields;
  query.key = params.key ?? apiKey;
  query.oauth_token = params.oauthToken;
  query.prettyPrint = params.prettyPrint;
  query.quotaUser = params.quotaUser;
  query.upload_protocol = params.uploadProtocol;
  query.uploadType = params.uploadType;
  return query;
}

function fillPath(template: string, values: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (whole: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the DoubleClick Bid Manager API v2.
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
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /** `GET /queries` — lists queries created by the current user. */
  async listQueries(params: ListQueriesParams = {}, options: RequestOptions = {}): Promise<ListQueriesResponse> {
    return this.request<ListQueriesResponse>(
      "GET",
      "/queries",
      {
        ...commonQuery(params, this.apiKey, this.accessToken),
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options
    );
  }

  /** `POST /queries` — creates a query. */
  async createQuery(
    body: Query,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Query> {
    return this.request<Query>(
      "POST",
      "/queries",
      commonQuery(params, this.apiKey, this.accessToken),
      options,
      body
    );
  }

  /** `DELETE /queries/{queryId}` — deletes a query and its reports. */
  async deleteQuery(
    queryId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/queries/{queryId}", { queryId }),
      commonQuery(params, this.apiKey, this.accessToken),
      options
    );
  }

  /** `GET /queries/{queryId}` — retrieves a query. */
  async getQuery(
    queryId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Query> {
    return this.request<Query>(
      "GET",
      fillPath("/queries/{queryId}", { queryId }),
      commonQuery(params, this.apiKey, this.accessToken),
      options
    );
  }

  /** `GET /queries/{queryId}/reports` — lists reports of a query. */
  async listReports(
    queryId: string,
    params: ListReportsParams = {},
    options: RequestOptions = {}
  ): Promise<ListReportsResponse> {
    return this.request<ListReportsResponse>(
      "GET",
      fillPath("/queries/{queryId}/reports", { queryId }),
      {
        ...commonQuery(params, this.apiKey, this.accessToken),
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options
    );
  }

  /** `GET /queries/{queryId}/reports/{reportId}` — retrieves a report. */
  async getReport(
    queryId: string,
    reportId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.request<Report>(
      "GET",
      fillPath("/queries/{queryId}/reports/{reportId}", { queryId, reportId }),
      commonQuery(params, this.apiKey, this.accessToken),
      options
    );
  }

  /** `POST /queries/{queryId}:run` — runs a stored query to generate a report. */
  async runQuery(
    queryId: string,
    body: RunQueryRequest = {},
    params: RunQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.request<Report>(
      "POST",
      fillPath("/queries/{queryId}:run", { queryId }),
      { ...commonQuery(params, this.apiKey, this.accessToken), synchronous: params.synchronous },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
