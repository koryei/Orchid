/**
 * Zero-dependency TypeScript SDK for the Adafruit IO REST API
 * (`apisguru-apis-adafruit.com-2.0.0-swagger`).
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
  { method: "GET", path: "/user", operationId: "currentUser" },
  { method: "POST", path: "/webhooks/feed/:token", operationId: "createWebhookFeedData" },
  { method: "POST", path: "/webhooks/feed/:token/raw", operationId: "createRawWebhookFeedData" },
  { method: "DELETE", path: "/{username}/activities", operationId: "destroyActivities" },
  { method: "GET", path: "/{username}/activities", operationId: "allActivities" },
  { method: "GET", path: "/{username}/activities/{type}", operationId: "getActivity" },
  { method: "GET", path: "/{username}/dashboards", operationId: "allDashboards" },
  { method: "POST", path: "/{username}/dashboards", operationId: "createDashboard" },
  { method: "GET", path: "/{username}/dashboards/{dashboard_id}/blocks", operationId: "allBlocks" },
  { method: "POST", path: "/{username}/dashboards/{dashboard_id}/blocks", operationId: "createBlock" },
  { method: "DELETE", path: "/{username}/dashboards/{dashboard_id}/blocks/{id}", operationId: "destroyBlock" },
  { method: "GET", path: "/{username}/dashboards/{dashboard_id}/blocks/{id}", operationId: "getBlock" },
  { method: "PATCH", path: "/{username}/dashboards/{dashboard_id}/blocks/{id}", operationId: "updateBlock" },
  { method: "PUT", path: "/{username}/dashboards/{dashboard_id}/blocks/{id}", operationId: "replaceBlock" },
  { method: "DELETE", path: "/{username}/dashboards/{id}", operationId: "destroyDashboard" },
  { method: "GET", path: "/{username}/dashboards/{id}", operationId: "getDashboard" },
  { method: "PATCH", path: "/{username}/dashboards/{id}", operationId: "updateDashboard" },
  { method: "PUT", path: "/{username}/dashboards/{id}", operationId: "replaceDashboard" },
  { method: "GET", path: "/{username}/feeds", operationId: "allFeeds" },
  { method: "POST", path: "/{username}/feeds", operationId: "createFeed" },
  { method: "DELETE", path: "/{username}/feeds/{feed_key}", operationId: "destroyFeed" },
  { method: "GET", path: "/{username}/feeds/{feed_key}", operationId: "getFeed" },
  { method: "PATCH", path: "/{username}/feeds/{feed_key}", operationId: "updateFeed" },
  { method: "PUT", path: "/{username}/feeds/{feed_key}", operationId: "replaceFeed" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data", operationId: "allData" },
  { method: "POST", path: "/{username}/feeds/{feed_key}/data", operationId: "createData" },
  { method: "POST", path: "/{username}/feeds/{feed_key}/data/batch", operationId: "batchCreateData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/chart", operationId: "chartData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/first", operationId: "firstData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/last", operationId: "lastData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/next", operationId: "nextData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/previous", operationId: "previousData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/retain", operationId: "retainData" },
  { method: "DELETE", path: "/{username}/feeds/{feed_key}/data/{id}", operationId: "destroyData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/data/{id}", operationId: "getData" },
  { method: "PATCH", path: "/{username}/feeds/{feed_key}/data/{id}", operationId: "updateData" },
  { method: "PUT", path: "/{username}/feeds/{feed_key}/data/{id}", operationId: "replaceData" },
  { method: "GET", path: "/{username}/feeds/{feed_key}/details", operationId: "getFeedDetails" },
  { method: "GET", path: "/{username}/groups", operationId: "allGroups" },
  { method: "POST", path: "/{username}/groups", operationId: "createGroup" },
  { method: "DELETE", path: "/{username}/groups/{group_key}", operationId: "destroyGroup" },
  { method: "GET", path: "/{username}/groups/{group_key}", operationId: "getGroup" },
  { method: "PATCH", path: "/{username}/groups/{group_key}", operationId: "updateGroup" },
  { method: "PUT", path: "/{username}/groups/{group_key}", operationId: "replaceGroup" },
  { method: "POST", path: "/{username}/groups/{group_key}/add", operationId: "addFeedToGroup" },
  { method: "POST", path: "/{username}/groups/{group_key}/data", operationId: "createGroupData" },
  { method: "GET", path: "/{username}/groups/{group_key}/feeds", operationId: "allGroupFeeds" },
  { method: "POST", path: "/{username}/groups/{group_key}/feeds", operationId: "createGroupFeed" },
  {
    method: "GET",
    path: "/{username}/groups/{group_key}/feeds/{feed_key}/data",
    operationId: "allGroupFeedData",
  },
  {
    method: "POST",
    path: "/{username}/groups/{group_key}/feeds/{feed_key}/data",
    operationId: "createGroupFeedData",
  },
  {
    method: "POST",
    path: "/{username}/groups/{group_key}/feeds/{feed_key}/data/batch",
    operationId: "batchCreateGroupFeedData",
  },
  { method: "POST", path: "/{username}/groups/{group_key}/remove", operationId: "removeFeedFromGroup" },
  { method: "GET", path: "/{username}/throttle", operationId: "getCurrentUserThrottle" },
  { method: "GET", path: "/{username}/tokens", operationId: "allTokens" },
  { method: "POST", path: "/{username}/tokens", operationId: "createToken" },
  { method: "DELETE", path: "/{username}/tokens/{id}", operationId: "destroyToken" },
  { method: "GET", path: "/{username}/tokens/{id}", operationId: "getToken" },
  { method: "PATCH", path: "/{username}/tokens/{id}", operationId: "updateToken" },
  { method: "PUT", path: "/{username}/tokens/{id}", operationId: "replaceToken" },
  { method: "GET", path: "/{username}/triggers", operationId: "allTriggers" },
  { method: "POST", path: "/{username}/triggers", operationId: "createTrigger" },
  { method: "DELETE", path: "/{username}/triggers/{id}", operationId: "destroyTrigger" },
  { method: "GET", path: "/{username}/triggers/{id}", operationId: "getTrigger" },
  { method: "PATCH", path: "/{username}/triggers/{id}", operationId: "updateTrigger" },
  { method: "PUT", path: "/{username}/triggers/{id}", operationId: "replaceTrigger" },
  { method: "GET", path: "/{username}/{type}/{type_id}/acl", operationId: "allPermissions" },
  { method: "POST", path: "/{username}/{type}/{type_id}/acl", operationId: "createPermission" },
  { method: "DELETE", path: "/{username}/{type}/{type_id}/acl/{id}", operationId: "destroyPermission" },
  { method: "GET", path: "/{username}/{type}/{type_id}/acl/{id}", operationId: "getPermission" },
  { method: "PATCH", path: "/{username}/{type}/{type_id}/acl/{id}", operationId: "updatePermission" },
  { method: "PUT", path: "/{username}/{type}/{type_id}/acl/{id}", operationId: "replacePermission" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** A user record returned by `GET /user`. */
export interface User {
  readonly id?: number;
  readonly username?: string;
  readonly name?: string;
  readonly color?: string;
  readonly time_zone?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A feed record. */
export interface Feed {
  readonly id?: number;
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly license?: string;
  readonly history?: boolean;
  readonly visibility?: "private" | "public";
  readonly unit_type?: string;
  readonly unit_symbol?: string;
  readonly status?: string;
  readonly status_notify?: boolean;
  readonly status_timeout?: number;
  readonly last_value?: string;
  readonly enabled?: boolean;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A group record. */
export interface Group {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly feeds?: readonly Feed[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A dashboard record. */
export interface Dashboard {
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly blocks?: readonly Block[];
}

/** A dashboard block record. */
export interface Block {
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly visual_type?: string;
  readonly column?: number;
  readonly row?: number;
  readonly size_x?: number;
  readonly size_y?: number;
}

/** A data record stored on a feed. */
export interface FeedData {
  readonly id?: string;
  readonly value?: string;
  readonly feed_id?: number;
  readonly group_id?: number;
  readonly lat?: number;
  readonly lon?: number;
  readonly ele?: number;
  readonly epoch?: number;
  readonly created_at?: string;
  readonly created_epoch?: number;
  readonly updated_at?: string;
  readonly completed_at?: string;
  readonly expiration?: string;
}

/** An activity log record. */
export interface Activity {
  readonly id?: number;
  readonly user_id?: number;
  readonly model?: string;
  readonly action?: string;
  readonly data?: Record<string, unknown>;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** An API token record. */
export interface Token {
  readonly token?: string;
}

/** A trigger record. */
export interface Trigger {
  readonly name?: string;
}

/** An access-control permission record. */
export interface Permission {
  readonly id?: number;
  readonly user_id?: number;
  readonly model?: "feed" | "group" | "dashboard";
  readonly object_id?: number;
  readonly scope?: "secret" | "public" | "user" | "organization";
  readonly scope_value?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** Data rate limit and current activity level. */
export interface Throttle {
  readonly data_rate_limit?: number;
  readonly active_data_rate?: number;
}

/** Aggregated chart payload for a feed. */
export interface ChartResponse {
  readonly columns?: readonly string[];
  readonly data?: readonly (readonly string[])[];
  readonly feed?: { readonly id?: number; readonly key?: string; readonly name?: string };
  readonly parameters?: Record<string, unknown>;
}

/** Body accepted when creating or updating a feed. */
export interface FeedInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
  readonly license?: string;
}

/** Body accepted when creating or updating a dashboard. */
export interface DashboardInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
}

/** Body accepted when creating or updating a block. */
export interface BlockInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
  readonly visual_type?: string;
  readonly column?: number;
  readonly row?: number;
  readonly size_x?: number;
  readonly size_y?: number;
  readonly dashboard_id?: number;
  readonly properties?: Record<string, unknown>;
}

/** Body accepted when creating or updating a data record. */
export interface DataInput {
  readonly value?: string;
  readonly lat?: string;
  readonly lon?: string;
  readonly ele?: string;
  readonly epoch?: number;
  readonly created_at?: string;
}

/** Body accepted when creating a group. */
export interface GroupInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
}

/** Body accepted when creating a token. */
export interface TokenInput {
  readonly token?: string;
}

/** Body accepted when creating or updating a trigger. */
export interface TriggerInput {
  readonly name?: string;
}

/** Body accepted when creating a permission. */
export interface PermissionInput {
  readonly mode?: "r" | "w" | "rw";
  readonly scope?: "secret" | "public" | "user" | "organization";
  readonly scope_value?: string;
}

/** Body accepted by the group multi-feed data endpoint. */
export interface GroupDataInput {
  readonly feeds: readonly { readonly key: string; readonly value: string }[];
  readonly created_at?: string;
  readonly location?: { readonly lat: number; readonly lon: number; readonly ele?: number };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-AIO-Key` header (or `X-AIO-Key` query parameter). */
  apiKey?: string;
  /** Send the API key as the `X-AIO-Key` query parameter instead of a header. */
  apiKeyInQuery?: boolean;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to a `Retry-After` driven backoff (default 2000). */
  maxRetryAfterMs?: number;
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

const DEFAULT_BASE_URL = "https://io.adafruit.com/api/v2";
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

function encodeSegment(key: string, params: PathParams): string {
  const value = params[key];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encodeURIComponent(String(value));
}

/** Substitute `{name}` and `:name` placeholders of an endpoint template. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template
    .split("/")
    .map((segment) => {
      if (segment.startsWith(":")) {
        return encodeSegment(segment.slice(1), params);
      }
      if (segment.startsWith("{") && segment.endsWith("}")) {
        return encodeSegment(segment.slice(1, -1), params);
      }
      return segment;
    })
    .join("/");
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.trim().length === 0) {
    return text;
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
 * Typed client for the Adafruit IO REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.AIO_KEY });
 * const feeds = await client.allFeeds({ username: "io_username" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyInQuery: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyInQuery = options.apiKeyInQuery ?? false;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
    if (this.apiKeyInQuery && this.apiKey !== undefined) {
      url.searchParams.set("X-AIO-Key", this.apiKey);
    }
    return url;
  }

  /** `GET /user` - information about the current user. */
  async currentUser(options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/user", { signal: options.signal });
  }

  /** `POST /webhooks/feed/:token` - send data to a feed via webhook URL. */
  async createWebhookFeedData(
    p: { token: string },
    c: Call<{ value?: string }> = {}
  ): Promise<FeedData> {
    return this.request<FeedData>("POST", "/webhooks/feed/:token", { ...c, path: p });
  }

  /** `POST /webhooks/feed/:token/raw` - send arbitrary data to a feed via webhook URL. */
  async createRawWebhookFeedData(p: { token: string }, c: Call = {}): Promise<FeedData> {
    return this.request<FeedData>("POST", "/webhooks/feed/:token/raw", { ...c, path: p });
  }

  /** `DELETE /{username}/activities` - delete all activities of the current user. */
  async destroyActivities(p: { username: string }, c: Call = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/{username}/activities", { ...c, path: p });
  }

  /** `GET /{username}/activities` - all activities for the current user. */
  async allActivities(
    p: { username: string },
    c: Call = {}
  ): Promise<Activity[]> {
    return this.request<Activity[]>("GET", "/{username}/activities", { ...c, path: p });
  }

  /** `GET /{username}/activities/{type}` - activities of one type. */
  async getActivity(
    p: { username: string; type: string },
    c: Call = {}
  ): Promise<Activity[]> {
    return this.request<Activity[]>("GET", "/{username}/activities/{type}", { ...c, path: p });
  }

  /** `GET /{username}/dashboards` - all dashboards for the current user. */
  async allDashboards(p: { username: string }, c: Call = {}): Promise<Dashboard[]> {
    return this.request<Dashboard[]>("GET", "/{username}/dashboards", { ...c, path: p });
  }

  /** `POST /{username}/dashboards` - create a dashboard. */
  async createDashboard(
    p: { username: string },
    c: Call<DashboardInput> = {}
  ): Promise<Dashboard> {
    return this.request<Dashboard>("POST", "/{username}/dashboards", { ...c, path: p });
  }

  /** `GET /{username}/dashboards/{dashboard_id}/blocks` - all blocks of a dashboard. */
  async allBlocks(
    p: { username: string; dashboard_id: string },
    c: Call = {}
  ): Promise<Block[]> {
    return this.request<Block[]>("GET", "/{username}/dashboards/{dashboard_id}/blocks", {
      ...c,
      path: p,
    });
  }

  /** `POST /{username}/dashboards/{dashboard_id}/blocks` - create a block. */
  async createBlock(
    p: { username: string; dashboard_id: string },
    c: Call<BlockInput> = {}
  ): Promise<Block> {
    return this.request<Block>("POST", "/{username}/dashboards/{dashboard_id}/blocks", {
      ...c,
      path: p,
    });
  }

  /** `DELETE /{username}/dashboards/{dashboard_id}/blocks/{id}` - delete a block. */
  async destroyBlock(
    p: { username: string; dashboard_id: string; id: string },
    c: Call = {}
  ): Promise<string> {
    return this.request<string>("DELETE", "/{username}/dashboards/{dashboard_id}/blocks/{id}", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/dashboards/{dashboard_id}/blocks/{id}` - fetch a block. */
  async getBlock(
    p: { username: string; dashboard_id: string; id: string },
    c: Call = {}
  ): Promise<Block> {
    return this.request<Block>("GET", "/{username}/dashboards/{dashboard_id}/blocks/{id}", {
      ...c,
      path: p,
    });
  }

  /** `PATCH /{username}/dashboards/{dashboard_id}/blocks/{id}` - update a block. */
  async updateBlock(
    p: { username: string; dashboard_id: string; id: string },
    c: Call<BlockInput> = {}
  ): Promise<Block> {
    return this.request<Block>("PATCH", "/{username}/dashboards/{dashboard_id}/blocks/{id}", {
      ...c,
      path: p,
    });
  }

  /** `PUT /{username}/dashboards/{dashboard_id}/blocks/{id}` - replace a block. */
  async replaceBlock(
    p: { username: string; dashboard_id: string; id: string },
    c: Call<BlockInput> = {}
  ): Promise<Block> {
    return this.request<Block>("PUT", "/{username}/dashboards/{dashboard_id}/blocks/{id}", {
      ...c,
      path: p,
    });
  }

  /** `DELETE /{username}/dashboards/{id}` - delete a dashboard. */
  async destroyDashboard(p: { username: string; id: string }, c: Call = {}): Promise<string> {
    return this.request<string>("DELETE", "/{username}/dashboards/{id}", { ...c, path: p });
  }

  /** `GET /{username}/dashboards/{id}` - fetch a dashboard. */
  async getDashboard(p: { username: string; id: string }, c: Call = {}): Promise<Dashboard> {
    return this.request<Dashboard>("GET", "/{username}/dashboards/{id}", { ...c, path: p });
  }

  /** `PATCH /{username}/dashboards/{id}` - update a dashboard. */
  async updateDashboard(
    p: { username: string; id: string },
    c: Call<DashboardInput> = {}
  ): Promise<Dashboard> {
    return this.request<Dashboard>("PATCH", "/{username}/dashboards/{id}", { ...c, path: p });
  }

  /** `PUT /{username}/dashboards/{id}` - replace a dashboard. */
  async replaceDashboard(
    p: { username: string; id: string },
    c: Call<DashboardInput> = {}
  ): Promise<Dashboard> {
    return this.request<Dashboard>("PUT", "/{username}/dashboards/{id}", { ...c, path: p });
  }

  /** `GET /{username}/feeds` - all feeds for the current user. */
  async allFeeds(p: { username: string }, c: Call = {}): Promise<Feed[]> {
    return this.request<Feed[]>("GET", "/{username}/feeds", { ...c, path: p });
  }

  /** `POST /{username}/feeds` - create a feed. */
  async createFeed(p: { username: string }, c: Call<FeedInput> = {}): Promise<Feed> {
    return this.request<Feed>("POST", "/{username}/feeds", { ...c, path: p });
  }

  /** `DELETE /{username}/feeds/{feed_key}` - delete a feed. */
  async destroyFeed(p: { username: string; feed_key: string }, c: Call = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/{username}/feeds/{feed_key}", { ...c, path: p });
  }

  /** `GET /{username}/feeds/{feed_key}` - fetch a feed by key. */
  async getFeed(p: { username: string; feed_key: string }, c: Call = {}): Promise<Feed> {
    return this.request<Feed>("GET", "/{username}/feeds/{feed_key}", { ...c, path: p });
  }

  /** `PATCH /{username}/feeds/{feed_key}` - update a feed. */
  async updateFeed(
    p: { username: string; feed_key: string },
    c: Call<FeedInput> = {}
  ): Promise<Feed> {
    return this.request<Feed>("PATCH", "/{username}/feeds/{feed_key}", { ...c, path: p });
  }

  /** `PUT /{username}/feeds/{feed_key}` - replace a feed. */
  async replaceFeed(
    p: { username: string; feed_key: string },
    c: Call<FeedInput> = {}
  ): Promise<Feed> {
    return this.request<Feed>("PUT", "/{username}/feeds/{feed_key}", { ...c, path: p });
  }

  /** `GET /{username}/feeds/{feed_key}/data` - all data for a feed. */
  async allData(p: { username: string; feed_key: string }, c: Call = {}): Promise<FeedData[]> {
    return this.request<FeedData[]>("GET", "/{username}/feeds/{feed_key}/data", { ...c, path: p });
  }

  /** `POST /{username}/feeds/{feed_key}/data` - create a data record. */
  async createData(
    p: { username: string; feed_key: string },
    c: Call<DataInput> = {}
  ): Promise<FeedData> {
    return this.request<FeedData>("POST", "/{username}/feeds/{feed_key}/data", { ...c, path: p });
  }

  /** `POST /{username}/feeds/{feed_key}/data/batch` - create many data records. */
  async batchCreateData(
    p: { username: string; feed_key: string },
    c: Call<readonly DataInput[]> = {}
  ): Promise<FeedData[]> {
    return this.request<FeedData[]>("POST", "/{username}/feeds/{feed_key}/data/batch", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/chart` - aggregated chart data. */
  async chartData(
    p: { username: string; feed_key: string },
    c: Call = {}
  ): Promise<ChartResponse> {
    return this.request<ChartResponse>("GET", "/{username}/feeds/{feed_key}/data/chart", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/first` - oldest data point in the queue. */
  async firstData(p: { username: string; feed_key: string }, c: Call = {}): Promise<FeedData> {
    return this.request<FeedData>("GET", "/{username}/feeds/{feed_key}/data/first", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/last` - newest data point in the queue. */
  async lastData(p: { username: string; feed_key: string }, c: Call = {}): Promise<FeedData> {
    return this.request<FeedData>("GET", "/{username}/feeds/{feed_key}/data/last", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/next` - next data point in the queue. */
  async nextData(p: { username: string; feed_key: string }, c: Call = {}): Promise<FeedData> {
    return this.request<FeedData>("GET", "/{username}/feeds/{feed_key}/data/next", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/previous` - previously processed data point. */
  async previousData(p: { username: string; feed_key: string }, c: Call = {}): Promise<FeedData> {
    return this.request<FeedData>("GET", "/{username}/feeds/{feed_key}/data/previous", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/retain` - last data in MQTT CSV format. */
  async retainData(p: { username: string; feed_key: string }, c: Call = {}): Promise<string> {
    return this.request<string>("GET", "/{username}/feeds/{feed_key}/data/retain", {
      ...c,
      path: p,
      raw: true,
    });
  }

  /** `DELETE /{username}/feeds/{feed_key}/data/{id}` - delete a data record. */
  async destroyData(
    p: { username: string; feed_key: string; id: string },
    c: Call = {}
  ): Promise<string> {
    return this.request<string>("DELETE", "/{username}/feeds/{feed_key}/data/{id}", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/data/{id}` - fetch a data record. */
  async getData(
    p: { username: string; feed_key: string; id: string },
    c: Call = {}
  ): Promise<FeedData> {
    return this.request<FeedData>("GET", "/{username}/feeds/{feed_key}/data/{id}", {
      ...c,
      path: p,
    });
  }

  /** `PATCH /{username}/feeds/{feed_key}/data/{id}` - update a data record. */
  async updateData(
    p: { username: string; feed_key: string; id: string },
    c: Call<DataInput> = {}
  ): Promise<FeedData> {
    return this.request<FeedData>("PATCH", "/{username}/feeds/{feed_key}/data/{id}", {
      ...c,
      path: p,
    });
  }

  /** `PUT /{username}/feeds/{feed_key}/data/{id}` - replace a data record. */
  async replaceData(
    p: { username: string; feed_key: string; id: string },
    c: Call<DataInput> = {}
  ): Promise<FeedData> {
    return this.request<FeedData>("PUT", "/{username}/feeds/{feed_key}/data/{id}", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/feeds/{feed_key}/details` - detailed feed record. */
  async getFeedDetails(p: { username: string; feed_key: string }, c: Call = {}): Promise<Feed> {
    return this.request<Feed>("GET", "/{username}/feeds/{feed_key}/details", { ...c, path: p });
  }

  /** `GET /{username}/groups` - all groups for the current user. */
  async allGroups(p: { username: string }, c: Call = {}): Promise<Group[]> {
    return this.request<Group[]>("GET", "/{username}/groups", { ...c, path: p });
  }

  /** `POST /{username}/groups` - create a group. */
  async createGroup(p: { username: string }, c: Call<GroupInput> = {}): Promise<Group> {
    return this.request<Group>("POST", "/{username}/groups", { ...c, path: p });
  }

  /** `DELETE /{username}/groups/{group_key}` - delete a group. */
  async destroyGroup(p: { username: string; group_key: string }, c: Call = {}): Promise<string> {
    return this.request<string>("DELETE", "/{username}/groups/{group_key}", { ...c, path: p });
  }

  /** `GET /{username}/groups/{group_key}` - fetch a group. */
  async getGroup(p: { username: string; group_key: string }, c: Call = {}): Promise<Group> {
    return this.request<Group>("GET", "/{username}/groups/{group_key}", { ...c, path: p });
  }

  /** `PATCH /{username}/groups/{group_key}` - update a group. */
  async updateGroup(
    p: { username: string; group_key: string },
    c: Call<GroupInput> = {}
  ): Promise<Group> {
    return this.request<Group>("PATCH", "/{username}/groups/{group_key}", { ...c, path: p });
  }

  /** `PUT /{username}/groups/{group_key}` - replace a group. */
  async replaceGroup(
    p: { username: string; group_key: string },
    c: Call<GroupInput> = {}
  ): Promise<Group> {
    return this.request<Group>("PUT", "/{username}/groups/{group_key}", { ...c, path: p });
  }

  /** `POST /{username}/groups/{group_key}/add` - add a feed to a group. */
  async addFeedToGroup(
    p: { username: string; group_key: string },
    c: Call = {}
  ): Promise<Group> {
    return this.request<Group>("POST", "/{username}/groups/{group_key}/add", { ...c, path: p });
  }

  /** `POST /{username}/groups/{group_key}/data` - create data for many group feeds. */
  async createGroupData(
    p: { username: string; group_key: string },
    c: Call<GroupDataInput> = {}
  ): Promise<FeedData[]> {
    return this.request<FeedData[]>("POST", "/{username}/groups/{group_key}/data", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/groups/{group_key}/feeds` - feeds of a group. */
  async allGroupFeeds(
    p: { username: string; group_key: string },
    c: Call = {}
  ): Promise<Feed[]> {
    return this.request<Feed[]>("GET", "/{username}/groups/{group_key}/feeds", { ...c, path: p });
  }

  /** `POST /{username}/groups/{group_key}/feeds` - create a feed inside a group. */
  async createGroupFeed(
    p: { username: string; group_key: string },
    c: Call<FeedInput> = {}
  ): Promise<Feed> {
    return this.request<Feed>("POST", "/{username}/groups/{group_key}/feeds", { ...c, path: p });
  }

  /** `GET /{username}/groups/{group_key}/feeds/{feed_key}/data` - feed data in a group. */
  async allGroupFeedData(
    p: { username: string; group_key: string; feed_key: string },
    c: Call = {}
  ): Promise<FeedData[]> {
    return this.request<FeedData[]>(
      "GET",
      "/{username}/groups/{group_key}/feeds/{feed_key}/data",
      { ...c, path: p }
    );
  }

  /** `POST /{username}/groups/{group_key}/feeds/{feed_key}/data` - create data in a group feed. */
  async createGroupFeedData(
    p: { username: string; group_key: string; feed_key: string },
    c: Call<DataInput> = {}
  ): Promise<FeedData> {
    return this.request<FeedData>(
      "POST",
      "/{username}/groups/{group_key}/feeds/{feed_key}/data",
      { ...c, path: p }
    );
  }

  /** `POST /{username}/groups/{group_key}/feeds/{feed_key}/data/batch` - batch data in a group feed. */
  async batchCreateGroupFeedData(
    p: { username: string; group_key: string; feed_key: string },
    c: Call<readonly DataInput[]> = {}
  ): Promise<FeedData[]> {
    return this.request<FeedData[]>(
      "POST",
      "/{username}/groups/{group_key}/feeds/{feed_key}/data/batch",
      { ...c, path: p }
    );
  }

  /** `POST /{username}/groups/{group_key}/remove` - remove a feed from a group. */
  async removeFeedFromGroup(
    p: { username: string; group_key: string },
    c: Call = {}
  ): Promise<Group> {
    return this.request<Group>("POST", "/{username}/groups/{group_key}/remove", { ...c, path: p });
  }

  /** `GET /{username}/throttle` - data rate limit and current activity level. */
  async getCurrentUserThrottle(p: { username: string }, c: Call = {}): Promise<Throttle> {
    return this.request<Throttle>("GET", "/{username}/throttle", { ...c, path: p });
  }

  /** `GET /{username}/tokens` - all tokens for the current user. */
  async allTokens(p: { username: string }, c: Call = {}): Promise<Token[]> {
    return this.request<Token[]>("GET", "/{username}/tokens", { ...c, path: p });
  }

  /** `POST /{username}/tokens` - create a token. */
  async createToken(p: { username: string }, c: Call<TokenInput> = {}): Promise<Token> {
    return this.request<Token>("POST", "/{username}/tokens", { ...c, path: p });
  }

  /** `DELETE /{username}/tokens/{id}` - delete a token. */
  async destroyToken(p: { username: string; id: string }, c: Call = {}): Promise<string> {
    return this.request<string>("DELETE", "/{username}/tokens/{id}", { ...c, path: p });
  }

  /** `GET /{username}/tokens/{id}` - fetch a token. */
  async getToken(p: { username: string; id: string }, c: Call = {}): Promise<Token> {
    return this.request<Token>("GET", "/{username}/tokens/{id}", { ...c, path: p });
  }

  /** `PATCH /{username}/tokens/{id}` - update a token. */
  async updateToken(
    p: { username: string; id: string },
    c: Call<TokenInput> = {}
  ): Promise<Token> {
    return this.request<Token>("PATCH", "/{username}/tokens/{id}", { ...c, path: p });
  }

  /** `PUT /{username}/tokens/{id}` - replace a token. */
  async replaceToken(
    p: { username: string; id: string },
    c: Call<TokenInput> = {}
  ): Promise<Token> {
    return this.request<Token>("PUT", "/{username}/tokens/{id}", { ...c, path: p });
  }

  /** `GET /{username}/triggers` - all triggers for the current user. */
  async allTriggers(p: { username: string }, c: Call = {}): Promise<Trigger[]> {
    return this.request<Trigger[]>("GET", "/{username}/triggers", { ...c, path: p });
  }

  /** `POST /{username}/triggers` - create a trigger. */
  async createTrigger(p: { username: string }, c: Call<TriggerInput> = {}): Promise<Trigger> {
    return this.request<Trigger>("POST", "/{username}/triggers", { ...c, path: p });
  }

  /** `DELETE /{username}/triggers/{id}` - delete a trigger. */
  async destroyTrigger(p: { username: string; id: string }, c: Call = {}): Promise<string> {
    return this.request<string>("DELETE", "/{username}/triggers/{id}", { ...c, path: p });
  }

  /** `GET /{username}/triggers/{id}` - fetch a trigger. */
  async getTrigger(p: { username: string; id: string }, c: Call = {}): Promise<Trigger> {
    return this.request<Trigger>("GET", "/{username}/triggers/{id}", { ...c, path: p });
  }

  /** `PATCH /{username}/triggers/{id}` - update a trigger. */
  async updateTrigger(
    p: { username: string; id: string },
    c: Call<TriggerInput> = {}
  ): Promise<Trigger> {
    return this.request<Trigger>("PATCH", "/{username}/triggers/{id}", { ...c, path: p });
  }

  /** `PUT /{username}/triggers/{id}` - replace a trigger. */
  async replaceTrigger(
    p: { username: string; id: string },
    c: Call<TriggerInput> = {}
  ): Promise<Trigger> {
    return this.request<Trigger>("PUT", "/{username}/triggers/{id}", { ...c, path: p });
  }

  /** `GET /{username}/{type}/{type_id}/acl` - permissions of a resource type. */
  async allPermissions(
    p: { username: string; type: string; type_id: string },
    c: Call = {}
  ): Promise<Permission[]> {
    return this.request<Permission[]>("GET", "/{username}/{type}/{type_id}/acl", {
      ...c,
      path: p,
    });
  }

  /** `POST /{username}/{type}/{type_id}/acl` - create a permission. */
  async createPermission(
    p: { username: string; type: string; type_id: string },
    c: Call<PermissionInput> = {}
  ): Promise<Permission> {
    return this.request<Permission>("POST", "/{username}/{type}/{type_id}/acl", {
      ...c,
      path: p,
    });
  }

  /** `DELETE /{username}/{type}/{type_id}/acl/{id}` - delete a permission. */
  async destroyPermission(
    p: { username: string; type: string; type_id: string; id: string },
    c: Call = {}
  ): Promise<string> {
    return this.request<string>("DELETE", "/{username}/{type}/{type_id}/acl/{id}", {
      ...c,
      path: p,
    });
  }

  /** `GET /{username}/{type}/{type_id}/acl/{id}` - fetch a permission. */
  async getPermission(
    p: { username: string; type: string; type_id: string; id: string },
    c: Call = {}
  ): Promise<Permission> {
    return this.request<Permission>("GET", "/{username}/{type}/{type_id}/acl/{id}", {
      ...c,
      path: p,
    });
  }

  /** `PATCH /{username}/{type}/{type_id}/acl/{id}` - update a permission. */
  async updatePermission(
    p: { username: string; type: string; type_id: string; id: string },
    c: Call<PermissionInput> = {}
  ): Promise<Permission> {
    return this.request<Permission>("PATCH", "/{username}/{type}/{type_id}/acl/{id}", {
      ...c,
      path: p,
    });
  }

  /** `PUT /{username}/{type}/{type_id}/acl/{id}` - replace a permission. */
  async replacePermission(
    p: { username: string; type: string; type_id: string; id: string },
    c: Call<PermissionInput> = {}
  ): Promise<Permission> {
    return this.request<Permission>("PUT", "/{username}/{type}/{type_id}/acl/{id}", {
      ...c,
      path: p,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and typed decoding. */
  async request<T>(
    method: string,
    template: string,
    call: Call = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (call.signal?.aborted === true) {
        controller.abort();
      } else {
        call.signal?.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && !this.apiKeyInQuery) {
          headers.set("X-AIO-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const hasBody = call.body !== undefined && method !== "GET" && method !== "HEAD";
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(call.body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
        call.signal?.removeEventListener("abort", forwardAbort);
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
      return Math.min(retryAfter * 1000, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
