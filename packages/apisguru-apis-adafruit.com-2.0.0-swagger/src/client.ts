/**
 * Zero-dependency TypeScript SDK for the Adafruit IO REST API
 * (`apisguru-apis-adafruit.com-2.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in a compact route table from which both
 * the `SDK_ENDPOINTS` manifest and the per-operation methods are derived, so
 * the shipped bundle stays tiny.
 */
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  assertSafeQueryValue,
  isPrototypePollutionKey,
  redactSecrets,
  serializeBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route table entry: `[method, path, operationId, rawFlag?]`. */
type Route = readonly [string, string, string, number?];

const ROUTES: readonly Route[] = [
  ["GET", "/user", "currentUser"],
  ["POST", "/webhooks/feed/:token", "createWebhookFeedData"],
  ["POST", "/webhooks/feed/:token/raw", "createRawWebhookFeedData"],
  ["DELETE", "/{username}/activities", "destroyActivities"],
  ["GET", "/{username}/activities", "allActivities"],
  ["GET", "/{username}/activities/{type}", "getActivity"],
  ["GET", "/{username}/dashboards", "allDashboards"],
  ["POST", "/{username}/dashboards", "createDashboard"],
  ["GET", "/{username}/dashboards/{dashboard_id}/blocks", "allBlocks"],
  ["POST", "/{username}/dashboards/{dashboard_id}/blocks", "createBlock"],
  ["DELETE", "/{username}/dashboards/{dashboard_id}/blocks/{id}", "destroyBlock"],
  ["GET", "/{username}/dashboards/{dashboard_id}/blocks/{id}", "getBlock"],
  ["PATCH", "/{username}/dashboards/{dashboard_id}/blocks/{id}", "updateBlock"],
  ["PUT", "/{username}/dashboards/{dashboard_id}/blocks/{id}", "replaceBlock"],
  ["DELETE", "/{username}/dashboards/{id}", "destroyDashboard"],
  ["GET", "/{username}/dashboards/{id}", "getDashboard"],
  ["PATCH", "/{username}/dashboards/{id}", "updateDashboard"],
  ["PUT", "/{username}/dashboards/{id}", "replaceDashboard"],
  ["GET", "/{username}/feeds", "allFeeds"],
  ["POST", "/{username}/feeds", "createFeed"],
  ["DELETE", "/{username}/feeds/{feed_key}", "destroyFeed"],
  ["GET", "/{username}/feeds/{feed_key}", "getFeed"],
  ["PATCH", "/{username}/feeds/{feed_key}", "updateFeed"],
  ["PUT", "/{username}/feeds/{feed_key}", "replaceFeed"],
  ["GET", "/{username}/feeds/{feed_key}/data", "allData"],
  ["POST", "/{username}/feeds/{feed_key}/data", "createData"],
  ["POST", "/{username}/feeds/{feed_key}/data/batch", "batchCreateData"],
  ["GET", "/{username}/feeds/{feed_key}/data/chart", "chartData"],
  ["GET", "/{username}/feeds/{feed_key}/data/first", "firstData"],
  ["GET", "/{username}/feeds/{feed_key}/data/last", "lastData"],
  ["GET", "/{username}/feeds/{feed_key}/data/next", "nextData"],
  ["GET", "/{username}/feeds/{feed_key}/data/previous", "previousData"],
  ["GET", "/{username}/feeds/{feed_key}/data/retain", "retainData", 1],
  ["DELETE", "/{username}/feeds/{feed_key}/data/{id}", "destroyData"],
  ["GET", "/{username}/feeds/{feed_key}/data/{id}", "getData"],
  ["PATCH", "/{username}/feeds/{feed_key}/data/{id}", "updateData"],
  ["PUT", "/{username}/feeds/{feed_key}/data/{id}", "replaceData"],
  ["GET", "/{username}/feeds/{feed_key}/details", "getFeedDetails"],
  ["GET", "/{username}/groups", "allGroups"],
  ["POST", "/{username}/groups", "createGroup"],
  ["DELETE", "/{username}/groups/{group_key}", "destroyGroup"],
  ["GET", "/{username}/groups/{group_key}", "getGroup"],
  ["PATCH", "/{username}/groups/{group_key}", "updateGroup"],
  ["PUT", "/{username}/groups/{group_key}", "replaceGroup"],
  ["POST", "/{username}/groups/{group_key}/add", "addFeedToGroup"],
  ["POST", "/{username}/groups/{group_key}/data", "createGroupData"],
  ["GET", "/{username}/groups/{group_key}/feeds", "allGroupFeeds"],
  ["POST", "/{username}/groups/{group_key}/feeds", "createGroupFeed"],
  ["GET", "/{username}/groups/{group_key}/feeds/{feed_key}/data", "allGroupFeedData"],
  ["POST", "/{username}/groups/{group_key}/feeds/{feed_key}/data", "createGroupFeedData"],
  ["POST", "/{username}/groups/{group_key}/feeds/{feed_key}/data/batch", "batchCreateGroupFeedData"],
  ["POST", "/{username}/groups/{group_key}/remove", "removeFeedFromGroup"],
  ["GET", "/{username}/throttle", "getCurrentUserThrottle"],
  ["GET", "/{username}/tokens", "allTokens"],
  ["POST", "/{username}/tokens", "createToken"],
  ["DELETE", "/{username}/tokens/{id}", "destroyToken"],
  ["GET", "/{username}/tokens/{id}", "getToken"],
  ["PATCH", "/{username}/tokens/{id}", "updateToken"],
  ["PUT", "/{username}/tokens/{id}", "replaceToken"],
  ["GET", "/{username}/triggers", "allTriggers"],
  ["POST", "/{username}/triggers", "createTrigger"],
  ["DELETE", "/{username}/triggers/{id}", "destroyTrigger"],
  ["GET", "/{username}/triggers/{id}", "getTrigger"],
  ["PATCH", "/{username}/triggers/{id}", "updateTrigger"],
  ["PUT", "/{username}/triggers/{id}", "replaceTrigger"],
  ["GET", "/{username}/{type}/{type_id}/acl", "allPermissions"],
  ["POST", "/{username}/{type}/{type_id}/acl", "createPermission"],
  ["DELETE", "/{username}/{type}/{type_id}/acl/{id}", "destroyPermission"],
  ["GET", "/{username}/{type}/{type_id}/acl/{id}", "getPermission"],
  ["PATCH", "/{username}/{type}/{type_id}/acl/{id}", "updatePermission"],
  ["PUT", "/{username}/{type}/{type_id}/acl/{id}", "replacePermission"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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
  return encodeURIComponent(assertSafePathParam(key, String(value)));
}

/** Substitute `{name}` and `:name` placeholders of an endpoint template. */
export function fillPath(template: string, params: PathParams = {}): string {
  const filled = template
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
  const segments = filled.split("/");
  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error("Path traversal rejected in endpoint path");
  }
  return filled;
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

/** Install one thin method per route on the client prototype. */
function install(proto: OrchidClient, routes: readonly Route[]): void {
  const target = proto as unknown as Record<string, unknown>;
  for (const [method, template, operationId, raw] of routes) {
    const needsPath = template.includes("{") || template.includes(":");
    target[operationId] = function dispatch(
      this: OrchidClient,
      first?: unknown,
      second?: unknown
    ): Promise<unknown> {
      const path = needsPath ? (first as PathParams) : undefined;
      const call = (needsPath ? second : first) as Call | undefined;
      const options: Call = { ...call, path };
      return this.request(method, template, raw === 1 ? { ...options, raw: true } : options);
    };
  }
}

/**
 * Typed operations of {@link OrchidClient}, one per OpenAPI operation.
 *
 * The methods are installed on the prototype from the route table, keeping the
 * runtime footprint minimal while preserving the full typed surface. Each
 * signature mirrors its OpenAPI operation: path parameters first, then the
 * shared {@link Call} options.
 */
export interface EndpointMethods {
  currentUser(options?: RequestOptions): Promise<User>;
  createWebhookFeedData(p: { token: string }, c?: Call<{ value?: string }>): Promise<FeedData>;
  createRawWebhookFeedData(p: { token: string }, c?: Call): Promise<FeedData>;
  destroyActivities(p: { username: string }, c?: Call): Promise<unknown>;
  allActivities(p: { username: string }, c?: Call): Promise<Activity[]>;
  getActivity(p: { username: string; type: string }, c?: Call): Promise<Activity[]>;
  allDashboards(p: { username: string }, c?: Call): Promise<Dashboard[]>;
  createDashboard(p: { username: string }, c?: Call<DashboardInput>): Promise<Dashboard>;
  allBlocks(p: { username: string; dashboard_id: string }, c?: Call): Promise<Block[]>;
  createBlock(p: { username: string; dashboard_id: string }, c?: Call<BlockInput>): Promise<Block>;
  destroyBlock(p: { username: string; dashboard_id: string; id: string }, c?: Call): Promise<string>;
  getBlock(p: { username: string; dashboard_id: string; id: string }, c?: Call): Promise<Block>;
  updateBlock(
    p: { username: string; dashboard_id: string; id: string },
    c?: Call<BlockInput>
  ): Promise<Block>;
  replaceBlock(
    p: { username: string; dashboard_id: string; id: string },
    c?: Call<BlockInput>
  ): Promise<Block>;
  destroyDashboard(p: { username: string; id: string }, c?: Call): Promise<string>;
  getDashboard(p: { username: string; id: string }, c?: Call): Promise<Dashboard>;
  updateDashboard(p: { username: string; id: string }, c?: Call<DashboardInput>): Promise<Dashboard>;
  replaceDashboard(
    p: { username: string; id: string },
    c?: Call<DashboardInput>
  ): Promise<Dashboard>;
  allFeeds(p: { username: string }, c?: Call): Promise<Feed[]>;
  createFeed(p: { username: string }, c?: Call<FeedInput>): Promise<Feed>;
  destroyFeed(p: { username: string; feed_key: string }, c?: Call): Promise<unknown>;
  getFeed(p: { username: string; feed_key: string }, c?: Call): Promise<Feed>;
  updateFeed(p: { username: string; feed_key: string }, c?: Call<FeedInput>): Promise<Feed>;
  replaceFeed(p: { username: string; feed_key: string }, c?: Call<FeedInput>): Promise<Feed>;
  allData(p: { username: string; feed_key: string }, c?: Call): Promise<FeedData[]>;
  createData(p: { username: string; feed_key: string }, c?: Call<DataInput>): Promise<FeedData>;
  batchCreateData(
    p: { username: string; feed_key: string },
    c?: Call<readonly DataInput[]>
  ): Promise<FeedData[]>;
  chartData(p: { username: string; feed_key: string }, c?: Call): Promise<ChartResponse>;
  firstData(p: { username: string; feed_key: string }, c?: Call): Promise<FeedData>;
  lastData(p: { username: string; feed_key: string }, c?: Call): Promise<FeedData>;
  nextData(p: { username: string; feed_key: string }, c?: Call): Promise<FeedData>;
  previousData(p: { username: string; feed_key: string }, c?: Call): Promise<FeedData>;
  retainData(p: { username: string; feed_key: string }, c?: Call): Promise<string>;
  destroyData(p: { username: string; feed_key: string; id: string }, c?: Call): Promise<string>;
  getData(p: { username: string; feed_key: string; id: string }, c?: Call): Promise<FeedData>;
  updateData(
    p: { username: string; feed_key: string; id: string },
    c?: Call<DataInput>
  ): Promise<FeedData>;
  replaceData(
    p: { username: string; feed_key: string; id: string },
    c?: Call<DataInput>
  ): Promise<FeedData>;
  getFeedDetails(p: { username: string; feed_key: string }, c?: Call): Promise<Feed>;
  allGroups(p: { username: string }, c?: Call): Promise<Group[]>;
  createGroup(p: { username: string }, c?: Call<GroupInput>): Promise<Group>;
  destroyGroup(p: { username: string; group_key: string }, c?: Call): Promise<string>;
  getGroup(p: { username: string; group_key: string }, c?: Call): Promise<Group>;
  updateGroup(p: { username: string; group_key: string }, c?: Call<GroupInput>): Promise<Group>;
  replaceGroup(p: { username: string; group_key: string }, c?: Call<GroupInput>): Promise<Group>;
  addFeedToGroup(p: { username: string; group_key: string }, c?: Call): Promise<Group>;
  createGroupData(
    p: { username: string; group_key: string },
    c?: Call<GroupDataInput>
  ): Promise<FeedData[]>;
  allGroupFeeds(p: { username: string; group_key: string }, c?: Call): Promise<Feed[]>;
  createGroupFeed(p: { username: string; group_key: string }, c?: Call<FeedInput>): Promise<Feed>;
  allGroupFeedData(
    p: { username: string; group_key: string; feed_key: string },
    c?: Call
  ): Promise<FeedData[]>;
  createGroupFeedData(
    p: { username: string; group_key: string; feed_key: string },
    c?: Call<DataInput>
  ): Promise<FeedData>;
  batchCreateGroupFeedData(
    p: { username: string; group_key: string; feed_key: string },
    c?: Call<readonly DataInput[]>
  ): Promise<FeedData[]>;
  removeFeedFromGroup(p: { username: string; group_key: string }, c?: Call): Promise<Group>;
  getCurrentUserThrottle(p: { username: string }, c?: Call): Promise<Throttle>;
  allTokens(p: { username: string }, c?: Call): Promise<Token[]>;
  createToken(p: { username: string }, c?: Call<TokenInput>): Promise<Token>;
  destroyToken(p: { username: string; id: string }, c?: Call): Promise<string>;
  getToken(p: { username: string; id: string }, c?: Call): Promise<Token>;
  updateToken(p: { username: string; id: string }, c?: Call<TokenInput>): Promise<Token>;
  replaceToken(p: { username: string; id: string }, c?: Call<TokenInput>): Promise<Token>;
  allTriggers(p: { username: string }, c?: Call): Promise<Trigger[]>;
  createTrigger(p: { username: string }, c?: Call<TriggerInput>): Promise<Trigger>;
  destroyTrigger(p: { username: string; id: string }, c?: Call): Promise<string>;
  getTrigger(p: { username: string; id: string }, c?: Call): Promise<Trigger>;
  updateTrigger(p: { username: string; id: string }, c?: Call<TriggerInput>): Promise<Trigger>;
  replaceTrigger(p: { username: string; id: string }, c?: Call<TriggerInput>): Promise<Trigger>;
  allPermissions(
    p: { username: string; type: string; type_id: string },
    c?: Call
  ): Promise<Permission[]>;
  createPermission(
    p: { username: string; type: string; type_id: string },
    c?: Call<PermissionInput>
  ): Promise<Permission>;
  destroyPermission(
    p: { username: string; type: string; type_id: string; id: string },
    c?: Call
  ): Promise<string>;
  getPermission(
    p: { username: string; type: string; type_id: string; id: string },
    c?: Call
  ): Promise<Permission>;
  updatePermission(
    p: { username: string; type: string; type_id: string; id: string },
    c?: Call<PermissionInput>
  ): Promise<Permission>;
  replacePermission(
    p: { username: string; type: string; type_id: string; id: string },
    c?: Call<PermissionInput>
  ): Promise<Permission>;
}

/** The typed operation surface merged onto {@link OrchidClient}. */
export interface OrchidClient extends EndpointMethods {}

/**
 * Typed client for the Adafruit IO REST API.
 *
 * Requests are hardened against SSRF origin overrides, path traversal, header
 * injection, prototype pollution and credential leakage in error messages.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.AIO_KEY });
 * const feeds = await client.allFeeds({ username: "io_username" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyInQuery: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  static {
    install(OrchidClient.prototype, ROUTES);
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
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
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Malformed request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const segments = url.pathname.split("/");
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error("Path traversal rejected in request URL");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isPrototypePollutionKey(key)) {
        throw new Error(`Prototype pollution attempt rejected in query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    if (this.apiKeyInQuery && this.apiKey !== undefined) {
      url.searchParams.set("X-AIO-Key", this.apiKey);
    }
    return url;
  }

  /** Execute one OpenAPI operation with retries, timeouts and typed decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    const hasBody = call.body !== undefined && method !== "GET" && method !== "HEAD";
    const payload = hasBody ? serializeBody(call.body) : undefined;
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
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
        }
        if (this.apiKey !== undefined && !this.apiKeyInQuery) {
          headers.set("X-AIO-Key", assertSafeHeaderValue("X-AIO-Key", this.apiKey));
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
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${template}`, [
            this.apiKey,
            url.searchParams.get("X-AIO-Key") ?? undefined,
          ]),
          response.status,
          parsed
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

export {
  MAX_BODY_DEPTH,
  MAX_PATH_PARAM_LENGTH,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  assertSafeQueryValue,
  isPrototypePollutionKey,
  redactSecrets,
  sanitizeDeep,
  serializeBody,
} from "./security";
