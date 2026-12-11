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
import type {
  Activity,
  Block,
  BlockInput,
  Call,
  ChartResponse,
  ClientOptions,
  Dashboard,
  DashboardInput,
  DataInput,
  Feed,
  FeedData,
  FeedInput,
  FetchLike,
  Group,
  GroupDataInput,
  GroupInput,
  PathParams,
  Permission,
  PermissionInput,
  QueryValue,
  RequestOptions,
  Throttle,
  Token,
  TokenInput,
  Trigger,
  TriggerInput,
  User,
} from "./types";

export * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every path except `/user` and the webhook receivers is user scoped. */
const U = "/{username}";

/**
 * Every operation of the OpenAPI document as flat whitespace separated
 * tokens: `METHOD path operationId` repeated, with `~` standing for the
 * repeated `/{username}` prefix. Keeping the whole catalogue in a single
 * string (instead of one object or method per endpoint) is what keeps the
 * minified gzipped bundle small.
 */
const TABLE = `GET /user currentUser
POST /webhooks/feed/:token createWebhookFeedData
POST /webhooks/feed/:token/raw createRawWebhookFeedData
DELETE ~/activities destroyActivities
GET ~/activities allActivities
GET ~/activities/{type} getActivity
GET ~/dashboards allDashboards
POST ~/dashboards createDashboard
GET ~/dashboards/{dashboard_id}/blocks allBlocks
POST ~/dashboards/{dashboard_id}/blocks createBlock
DELETE ~/dashboards/{dashboard_id}/blocks/{id} destroyBlock
GET ~/dashboards/{dashboard_id}/blocks/{id} getBlock
PATCH ~/dashboards/{dashboard_id}/blocks/{id} updateBlock
PUT ~/dashboards/{dashboard_id}/blocks/{id} replaceBlock
DELETE ~/dashboards/{id} destroyDashboard
GET ~/dashboards/{id} getDashboard
PATCH ~/dashboards/{id} updateDashboard
PUT ~/dashboards/{id} replaceDashboard
GET ~/feeds allFeeds
POST ~/feeds createFeed
DELETE ~/feeds/{feed_key} destroyFeed
GET ~/feeds/{feed_key} getFeed
PATCH ~/feeds/{feed_key} updateFeed
PUT ~/feeds/{feed_key} replaceFeed
GET ~/feeds/{feed_key}/data allData
POST ~/feeds/{feed_key}/data createData
POST ~/feeds/{feed_key}/data/batch batchCreateData
GET ~/feeds/{feed_key}/data/chart chartData
GET ~/feeds/{feed_key}/data/first firstData
GET ~/feeds/{feed_key}/data/last lastData
GET ~/feeds/{feed_key}/data/next nextData
GET ~/feeds/{feed_key}/data/previous previousData
GET ~/feeds/{feed_key}/data/retain retainData
DELETE ~/feeds/{feed_key}/data/{id} destroyData
GET ~/feeds/{feed_key}/data/{id} getData
PATCH ~/feeds/{feed_key}/data/{id} updateData
PUT ~/feeds/{feed_key}/data/{id} replaceData
GET ~/feeds/{feed_key}/details getFeedDetails
GET ~/groups allGroups
POST ~/groups createGroup
DELETE ~/groups/{group_key} destroyGroup
GET ~/groups/{group_key} getGroup
PATCH ~/groups/{group_key} updateGroup
PUT ~/groups/{group_key} replaceGroup
POST ~/groups/{group_key}/add addFeedToGroup
POST ~/groups/{group_key}/data createGroupData
GET ~/groups/{group_key}/feeds allGroupFeeds
POST ~/groups/{group_key}/feeds createGroupFeed
GET ~/groups/{group_key}/feeds/{feed_key}/data allGroupFeedData
POST ~/groups/{group_key}/feeds/{feed_key}/data createGroupFeedData
POST ~/groups/{group_key}/feeds/{feed_key}/data/batch batchCreateGroupFeedData
POST ~/groups/{group_key}/remove removeFeedFromGroup
GET ~/throttle getCurrentUserThrottle
GET ~/tokens allTokens
POST ~/tokens createToken
DELETE ~/tokens/{id} destroyToken
GET ~/tokens/{id} getToken
PATCH ~/tokens/{id} updateToken
PUT ~/tokens/{id} replaceToken
GET ~/triggers allTriggers
POST ~/triggers createTrigger
DELETE ~/triggers/{id} destroyTrigger
GET ~/triggers/{id} getTrigger
PATCH ~/triggers/{id} updateTrigger
PUT ~/triggers/{id} replaceTrigger
GET ~/{type}/{type_id}/acl allPermissions
POST ~/{type}/{type_id}/acl createPermission
DELETE ~/{type}/{type_id}/acl/{id} destroyPermission
GET ~/{type}/{type_id}/acl/{id} getPermission
PATCH ~/{type}/{type_id}/acl/{id} updatePermission
PUT ~/{type}/{type_id}/acl/{id} replacePermission`.split(/\s+/);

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

const BASE = "https://io.adafruit.com/api/v2";
const RETRYABLE = [429, 502, 503, 504];
const ABSOLUTE = /^[a-z][a-z0-9+.-]*:/i;
const DOT = /\/\.\.?(\/|$)/;
const PLACEHOLDER = /[:{]/;
const TRAVERSAL = "Path traversal rejected";
const SSRF = "URL origin mismatch (SSRF blocked)";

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
      if (segment[0] === ":") {
        return encodeSegment(segment.slice(1), params);
      }
      if (segment[0] === "{" && segment.endsWith("}")) {
        return encodeSegment(segment.slice(1, -1), params);
      }
      return segment;
    })
    .join("/");
  if (DOT.test(filled)) {
    throw new Error(`${TRAVERSAL} in endpoint path`);
  }
  return filled;
}

/** Route rows: `[method, resolved path template, operationId]`. */
const ROWS: [string, string, string][] = [];
for (let i = 0; i < TABLE.length; i += 3) {
  ROWS.push([TABLE[i]!, TABLE[i + 1]!.replace("~", U), TABLE[i + 2]!]);
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Install one thin dispatcher per route on the client prototype. */
function install(proto: OrchidClient): void {
  const target = proto as unknown as Record<string, unknown>;
  for (const [method, template, operationId] of ROWS) {
    const withPath = PLACEHOLDER.test(template);
    const raw = template.endsWith("/retain");
    target[operationId] = function (this: OrchidClient, first?: unknown, second?: unknown) {
      const call = (withPath ? second : first) as Call | undefined;
      return this.request(method, template, {
        ...call,
        path: withPath ? (first as PathParams) : undefined,
        raw: raw || call?.raw,
      });
    };
  }
}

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
    install(OrchidClient.prototype);
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? BASE).replace(/\/$/, "");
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
    if (ABSOLUTE.test(path) || path.startsWith("//")) {
      throw new Error(SSRF);
    }
    const url = new URL(`${this.baseUrl}${path[0] === "/" ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.username || url.password) {
      throw new Error(SSRF);
    }
    if (DOT.test(url.pathname)) {
      throw new Error(`${TRAVERSAL} in request URL`);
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
    const payload =
      call.body === undefined || method === "GET" || method === "HEAD"
        ? undefined
        : serializeBody(call.body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const signal =
        call.signal === undefined
          ? controller.signal
          : AbortSignal.any([controller.signal, call.signal]);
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
        const response = await this.fetchFn(url, { method, headers, body: payload, signal });
        const text = await response.text();
        let parsed: unknown = text;
        if (!call.raw && text.trim()) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, this.delay(response, attempt)));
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, this.baseDelayMs * (attempt + 1)));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, this.maxRetryAfterMs)
      : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
