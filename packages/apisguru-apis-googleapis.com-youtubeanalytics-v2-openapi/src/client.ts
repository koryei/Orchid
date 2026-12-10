/**
 * Zero-dependency TypeScript SDK for the YouTube Analytics API v2
 * (`apisguru-apis-googleapis.com-youtubeanalytics-v2-openapi`).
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
  { method: "DELETE", path: "/v2/groupItems", operationId: "youtubeAnalytics.groupItems.delete" },
  { method: "GET", path: "/v2/groupItems", operationId: "youtubeAnalytics.groupItems.list" },
  { method: "POST", path: "/v2/groupItems", operationId: "youtubeAnalytics.groupItems.insert" },
  { method: "DELETE", path: "/v2/groups", operationId: "youtubeAnalytics.groups.delete" },
  { method: "GET", path: "/v2/groups", operationId: "youtubeAnalytics.groups.list" },
  { method: "POST", path: "/v2/groups", operationId: "youtubeAnalytics.groups.insert" },
  { method: "PUT", path: "/v2/groups", operationId: "youtubeAnalytics.groups.update" },
  { method: "GET", path: "/v2/reports", operationId: "youtubeAnalytics.reports.query" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Parameters shared by every operation of the API. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  readonly xgafv?: "1" | "2";
  /** OAuth access token. */
  readonly accessToken?: string;
  /** Data format for the response. */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Quota bucket identifier (max 40 characters). */
  readonly quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  readonly uploadProtocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  readonly uploadType?: string;
}

/** Describes one specific error. */
export interface ErrorProto {
  readonly argument?: readonly string[];
  readonly code?: string;
  readonly debugInfo?: string;
  readonly domain?: string;
  readonly externalErrorMessage?: string;
  readonly location?: string;
  readonly locationType?: "PATH" | "OTHER" | "PARAMETER";
}

/** Request error information. */
export interface Errors {
  readonly code?: string;
  readonly error?: readonly ErrorProto[];
  readonly requestId?: string;
}

/** Empty response. */
export interface EmptyResponse {
  readonly errors?: Errors;
}

/** A group's content details. */
export interface GroupContentDetails {
  readonly itemCount?: string;
  readonly itemType?: string;
}

/** Basic group information. */
export interface GroupSnippet {
  readonly publishedAt?: string;
  readonly title?: string;
}

/** A group. */
export interface Group {
  readonly contentDetails?: GroupContentDetails;
  readonly errors?: Errors;
  readonly etag?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly snippet?: GroupSnippet;
}

/** The resource included in a group item. */
export interface GroupItemResource {
  readonly id?: string;
  readonly kind?: string;
}

/** A group item. */
export interface GroupItem {
  readonly errors?: Errors;
  readonly etag?: string;
  readonly groupId?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly resource?: GroupItemResource;
}

/** Response message for GroupsService.ListGroupItems. */
export interface ListGroupItemsResponse {
  readonly errors?: Errors;
  readonly etag?: string;
  readonly items?: readonly GroupItem[];
  readonly kind?: string;
}

/** Response message for GroupsService.ListGroups. */
export interface ListGroupsResponse {
  readonly errors?: Errors;
  readonly etag?: string;
  readonly items?: readonly Group[];
  readonly kind?: string;
  readonly nextPageToken?: string;
}

/** The description of a column of the result table. */
export interface ResultTableColumnHeader {
  readonly columnType?: string;
  readonly dataType?: string;
  readonly name?: string;
}

/** Response message for TargetedQueriesService.Query. */
export interface QueryResponse {
  readonly columnHeaders?: readonly ResultTableColumnHeader[];
  readonly errors?: Errors;
  readonly kind?: string;
  readonly rows?: readonly (readonly unknown[])[];
}

/** Constructor options for {@link YouTubeAnalyticsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Query parameters for `groupItems.delete`. */
export interface GroupItemsDeleteParams extends CommonParams {
  /** The YouTube group item ID of the group item being deleted. */
  readonly id?: string;
  /** Content owner the authorized user acts on behalf of. */
  readonly onBehalfOfContentOwner?: string;
}

/** Query parameters for `groupItems.list`. */
export interface GroupItemsListParams extends CommonParams {
  /** Unique ID of the group whose items are retrieved. */
  readonly groupId?: string;
  /** Content owner the authorized user acts on behalf of. */
  readonly onBehalfOfContentOwner?: string;
}

/** Query parameters for `groups.list`. */
export interface GroupsListParams extends CommonParams {
  /** Comma-separated list of group IDs. */
  readonly id?: string;
  /** Set to true to retrieve all groups owned by the authenticated user. */
  readonly mine?: boolean;
  /** Content owner the authorized user acts on behalf of. */
  readonly onBehalfOfContentOwner?: string;
  /** Page token identifying a specific page in the result set. */
  readonly pageToken?: string;
}

/** Query parameters for `reports.query`. */
export interface ReportsQueryParams extends CommonParams {
  /** Currency to which financial metrics are converted (e.g. `USD`). */
  readonly currency?: string;
  /** Comma-separated list of dimensions (e.g. `ageGroup,gender`). */
  readonly dimensions?: string;
  /** End date in `YYYY-MM-DD` format. */
  readonly endDate: string;
  /** Semicolon-separated filters (e.g. `video==abc;country==IT`). */
  readonly filters?: string;
  /** Channel (`channel==ID`) or content owner (`contentOwner==NAME`). */
  readonly ids: string;
  /** Retrieve historical channel data from before content-owner linking. */
  readonly includeHistoricalChannelData?: boolean;
  /** Maximum number of rows to include in the response. */
  readonly maxResults?: number;
  /** Comma-separated list of metrics (e.g. `views,likes,dislikes`). */
  readonly metrics: string;
  /** Comma-separated dimensions or metrics determining the sort order. */
  readonly sort?: string;
  /** Start date in `YYYY-MM-DD` format. */
  readonly startDate: string;
  /** One-based index of the first entity to retrieve. */
  readonly startIndex?: number;
}

const DEFAULT_BASE_URL = "https://youtubeanalytics.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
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

function queryOf(
  common: CommonParams | undefined,
  extra: Record<string, QueryValue> = {}
): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { ...extra };
  if (common) {
    query["$.xgafv"] = common.xgafv;
    query.access_token = common.accessToken;
    query.alt = common.alt;
    query.callback = common.callback;
    query.fields = common.fields;
    query.key = common.key;
    query.oauth_token = common.oauthToken;
    query.prettyPrint = common.prettyPrint;
    query.quotaUser = common.quotaUser;
    query.upload_protocol = common.uploadProtocol;
    query.uploadType = common.uploadType;
  }
  return query;
}

/**
 * Typed client for the YouTube Analytics API v2.
 *
 * @example
 * const client = new YouTubeAnalyticsClient();
 * const groups = await client.listGroups({ mine: true });
 */
export class YouTubeAnalyticsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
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

  /** `DELETE /v2/groupItems` — removes an item from a group. */
  async deleteGroupItem(
    params: GroupItemsDeleteParams = {},
    options: RequestOptions = {}
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DELETE",
      "/v2/groupItems",
      queryOf(params, { id: params.id, onBehalfOfContentOwner: params.onBehalfOfContentOwner }),
      undefined,
      options
    );
  }

  /** `GET /v2/groupItems` — returns group items matching the request. */
  async listGroupItems(
    params: GroupItemsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListGroupItemsResponse> {
    return this.request<ListGroupItemsResponse>(
      "GET",
      "/v2/groupItems",
      queryOf(params, { groupId: params.groupId, onBehalfOfContentOwner: params.onBehalfOfContentOwner }),
      undefined,
      options
    );
  }

  /** `POST /v2/groupItems` — creates a group item. */
  async insertGroupItem(
    body: GroupItem,
    params: { readonly onBehalfOfContentOwner?: string } & CommonParams = {},
    options: RequestOptions = {}
  ): Promise<GroupItem> {
    return this.request<GroupItem>(
      "POST",
      "/v2/groupItems",
      queryOf(params, { onBehalfOfContentOwner: params.onBehalfOfContentOwner }),
      body,
      options
    );
  }

  /** `DELETE /v2/groups` — deletes a group. */
  async deleteGroup(
    params: { readonly id?: string; readonly onBehalfOfContentOwner?: string } & CommonParams = {},
    options: RequestOptions = {}
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DELETE",
      "/v2/groups",
      queryOf(params, { id: params.id, onBehalfOfContentOwner: params.onBehalfOfContentOwner }),
      undefined,
      options
    );
  }

  /** `GET /v2/groups` — returns groups matching the request. */
  async listGroups(params: GroupsListParams = {}, options: RequestOptions = {}): Promise<ListGroupsResponse> {
    return this.request<ListGroupsResponse>(
      "GET",
      "/v2/groups",
      queryOf(params, {
        id: params.id,
        mine: params.mine,
        onBehalfOfContentOwner: params.onBehalfOfContentOwner,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v2/groups` — creates a group. */
  async insertGroup(
    body: Group,
    params: { readonly onBehalfOfContentOwner?: string } & CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Group> {
    return this.request<Group>(
      "POST",
      "/v2/groups",
      queryOf(params, { onBehalfOfContentOwner: params.onBehalfOfContentOwner }),
      body,
      options
    );
  }

  /** `PUT /v2/groups` — modifies a group. */
  async updateGroup(
    body: Group,
    params: { readonly onBehalfOfContentOwner?: string } & CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Group> {
    return this.request<Group>(
      "PUT",
      "/v2/groups",
      queryOf(params, { onBehalfOfContentOwner: params.onBehalfOfContentOwner }),
      body,
      options
    );
  }

  /** `GET /v2/reports` — retrieves YouTube Analytics reports. */
  async queryReports(params: ReportsQueryParams, options: RequestOptions = {}): Promise<QueryResponse> {
    return this.request<QueryResponse>(
      "GET",
      "/v2/reports",
      queryOf(params, {
        currency: params.currency,
        dimensions: params.dimensions,
        endDate: params.endDate,
        filters: params.filters,
        ids: params.ids,
        includeHistoricalChannelData: params.includeHistoricalChannelData,
        maxResults: params.maxResults,
        metrics: params.metrics,
        sort: params.sort,
        startDate: params.startDate,
        startIndex: params.startIndex,
      }),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, {}, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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

/** Convenience factory mirroring `new YouTubeAnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): YouTubeAnalyticsClient {
  return new YouTubeAnalyticsClient(options);
}
