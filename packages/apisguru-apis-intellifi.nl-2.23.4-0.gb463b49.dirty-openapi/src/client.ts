/**
 * Zero-dependency TypeScript SDK for the Intellifi Brain Web API
 * (`apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table; the strongly typed
 * convenience methods are installed from that table, so adding an operation
 * costs a single table row instead of a hand written method.
 */

import {
  assertSafeBaseUrl,
  assertSafeJson,
  assertSafeKey,
  assertSafeRequestPath,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string | number>;

/** JSON-serialisable request body. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query parameters shared by every collection GET in the Brain API. */
export interface ListParams {
  after?: string;
  after_id?: string;
  before?: string;
  before_id?: string;
  from?: string;
  from_id?: string;
  id_only?: boolean;
  limit?: number;
  populate?: string;
  results_only?: boolean;
  select?: string;
  sort?: string;
  until?: string;
  until_id?: string;
  timeout_s?: number;
  id?: string;
  time_created?: string;
  time_updated?: string;
}

/** Query parameters filtered by resource-specific fields. */
export type FilterParams = Record<string, QueryValue>;

/** Options accepted by the generic request methods. */
export interface CallOptions extends RequestOptions {
  path?: PathParams;
  query?: FilterParams;
  body?: JsonValue;
  form?: FormData;
  headers?: Record<string, string>;
}

/** Constructor options for {@link BrainClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `X-Api-Key` header. */
  apiKey?: string;
  /** Session cookie value for `brain.sid` (admin/user endpoints). */
  sessionCookie?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * Single-flight token refresher invoked once per stale token when the API
   * answers 401. Concurrent requests share the same in-flight promise.
   */
  refreshToken?: (staleToken: string | undefined) => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Error thrown when every attempt exceeded the per-attempt timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;
  readonly method: string;
  readonly path: string;

  constructor(timeoutMs: number, method: string, path: string) {
    super(`Request timed out after ${timeoutMs}ms: ${method} ${path}`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
    this.method = method;
    this.path = path;
  }
}

const DEFAULT_BASE_URL = "{protocol}://{customer}.intellifi.{tld}/api";
const DEFAULT_SERVER_VALUES: Readonly<Record<string, string>> = {
  protocol: "https",
  customer: "brain",
  tld: "cloud",
};
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Expand the OpenAPI server template with the document defaults or overrides. */
export function resolveServerUrl(
  template: string = DEFAULT_BASE_URL,
  variables: Readonly<Record<string, string>> = {}
): string {
  const merged = { ...DEFAULT_SERVER_VALUES, ...variables };
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = merged[name];
    return value === undefined ? match : value;
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse `Retry-After` as delta-seconds or an HTTP-date; null when unusable. */
export function parseRetryAfter(value: string | null | undefined, now: number = Date.now()): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - now);
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const isJson = contentType.includes("json") || /^\s*[[{]/.test(text);
  if (!isJson) {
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

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return sanitizePathValue(name, String(value));
  });
}

function appendQuery(url: URL, query: FilterParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    assertSafeKey(key, "query parameters");
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/** Network-level failures that are safe to retry (fetch rejects with TypeError). */
function isRetryableNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

/**
 * Route table: `operationId`, HTTP verb and path template of every operation.
 * `SDK_ENDPOINTS` and the typed convenience methods are both derived from it.
 */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["getAuthinfo", "GET", "/authinfo"],
  ["getBlobs", "GET", "/blobs"],
  ["addBlob", "POST", "/blobs"],
  ["deleteBlob", "DELETE", "/blobs/{id}"],
  ["getBlobMetadataById", "GET", "/blobs/{id}"],
  ["getBlobById", "GET", "/blobs/{id}/download/{filename}"],
  ["uploadBlobById", "POST", "/blobs/{id}/upload"],
  ["getEvents", "GET", "/events"],
  ["getEventById", "GET", "/events/{id}"],
  ["getItems", "GET", "/items"],
  ["addItem", "POST", "/items"],
  ["deleteItem", "DELETE", "/items/{id}"],
  ["getItemById", "GET", "/items/{id}"],
  ["updateItem", "PUT", "/items/{id}"],
  ["getKeys", "GET", "/keys"],
  ["addKey", "POST", "/keys"],
  ["deleteKey", "DELETE", "/keys/{id}"],
  ["getKeyById", "GET", "/keys/{id}"],
  ["updateKey", "PUT", "/keys/{id}"],
  ["getKvPairs", "GET", "/kvpairs"],
  ["addKvPairs", "POST", "/kvpairs"],
  ["deleteKvPair", "DELETE", "/kvpairs/{id}"],
  ["getKvPairsById", "GET", "/kvpairs/{id}"],
  ["updateKvPair", "PUT", "/kvpairs/{id}"],
  ["getLocationRules", "GET", "/locationrules"],
  ["addLocationRule", "POST", "/locationrules"],
  ["deleteLocationRule", "DELETE", "/locationrules/{id}"],
  ["getLocationRuleById", "GET", "/locationrules/{id}"],
  ["updateLocationRule", "PUT", "/locationrules/{id}"],
  ["getLocations", "GET", "/locations"],
  ["addLocation", "POST", "/locations"],
  ["deleteLocation", "DELETE", "/locations/{id}"],
  ["getLocationById", "GET", "/locations/{id}"],
  ["updateLocation", "PUT", "/locations/{id}"],
  ["getPresences", "GET", "/presences"],
  ["getPresenceById", "GET", "/presences/{id}"],
  ["getServices", "GET", "/services"],
  ["getServiceById", "GET", "/services/{id}"],
  ["updateService", "PUT", "/services/{id}"],
  ["getItemLists", "GET", "/sets/itemlists"],
  ["addItemList", "POST", "/sets/itemlists"],
  ["deleteItemSet", "DELETE", "/sets/itemlists/{id}"],
  ["getItemListById", "GET", "/sets/itemlists/{id}"],
  ["updateItemList", "PUT", "/sets/itemlists/{id}"],
  ["getItemListIdsById", "GET", "/sets/itemlists/{id}/ids"],
  ["addItemIdsList", "POST", "/sets/itemlists/{id}/ids"],
  ["deleteItemIdFromItemList", "DELETE", "/sets/itemlists/{id}/ids/{itemId}"],
  ["getSpotLists", "GET", "/sets/spotlists"],
  ["addSpotList", "POST", "/sets/spotlists"],
  ["deleteSpotList", "DELETE", "/sets/spotlists/{id}"],
  ["getSpotListById", "GET", "/sets/spotlists/{id}"],
  ["updateSpotList", "PUT", "/sets/spotlists/{id}"],
  ["getSpotListIdsById", "GET", "/sets/spotlists/{id}/ids"],
  ["addItemIdsSpotList", "POST", "/sets/spotlists/{id}/ids"],
  ["deleteItemIdFromSpotList", "DELETE", "/sets/spotlists/{id}/ids/{itemId}"],
  ["getSpots", "GET", "/spots"],
  ["getSpotById", "GET", "/spots/{id}"],
  ["updateSpot", "PUT", "/spots/{id}"],
  ["getSpotSetsById", "GET", "/spots/{id}/sets"],
  ["addSpotSet", "POST", "/spots/{id}/sets"],
  ["getSpotSetById", "GET", "/spots/{id}/sets/{setId}"],
  ["updateSpotSet", "PUT", "/spots/{id}/sets/{setId}"],
  ["getSpotsets", "GET", "/spotsets"],
  ["addSpotset", "POST", "/spotsets"],
  ["getSpotsetById", "GET", "/spotsets/{id}"],
  ["updateSpotset", "PUT", "/spotsets/{id}"],
  ["getSubscriptions", "GET", "/subscriptions"],
  ["addSubscription", "POST", "/subscriptions"],
  ["deleteSubscription", "DELETE", "/subscriptions/{id}"],
  ["getSubscriptionById", "GET", "/subscriptions/{id}"],
  ["updateSubscription", "PUT", "/subscriptions/{id}"],
  ["getEventsForSubscriptionById", "GET", "/subscriptions/{id}/events"],
  ["getUsers", "GET", "/users"],
  ["addUser", "POST", "/users"],
  ["deleteUser", "DELETE", "/users/{id}"],
  ["getUserById", "GET", "/users/{id}"],
  ["updateUser", "PUT", "/users/{id}"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** GET operations without query parameters: they take options as first argument. */
const NO_QUERY = new Set(["getAuthinfo", "getSpotsets"]);

/** Verbs that carry a request payload. */
const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

function pathNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Typed convenience methods, one per route: `getItemById(id, options)` for
 * `GET /items/{id}`, `updateItem(id, body, options)` for `PUT /items/{id}`,
 * collection GETs accept a query record and body-carrying verbs accept a JSON
 * body (or `FormData`) right after the path parameters.
 */
export interface BrainClient {
  getAuthinfo(options?: RequestOptions): Promise<JsonValue>;
  getBlobs(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addBlob(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteBlob(id: string, options?: RequestOptions): Promise<JsonValue>;
  getBlobMetadataById(id: string, options?: RequestOptions): Promise<JsonValue>;
  getBlobById(id: string, filename: string, options?: RequestOptions): Promise<unknown>;
  uploadBlobById(id: string, form: FormData, options?: RequestOptions): Promise<unknown>;
  getEvents(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  getEventById(id: string, options?: RequestOptions): Promise<JsonValue>;
  getItems(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addItem(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteItem(id: string, options?: RequestOptions): Promise<JsonValue>;
  getItemById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateItem(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getKeys(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addKey(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteKey(id: string, options?: RequestOptions): Promise<JsonValue>;
  getKeyById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateKey(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getKvPairs(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addKvPairs(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteKvPair(id: string, options?: RequestOptions): Promise<JsonValue>;
  getKvPairsById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateKvPair(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getLocationRules(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addLocationRule(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteLocationRule(id: string, options?: RequestOptions): Promise<JsonValue>;
  getLocationRuleById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateLocationRule(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getLocations(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addLocation(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteLocation(id: string, options?: RequestOptions): Promise<JsonValue>;
  getLocationById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateLocation(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getPresences(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  getPresenceById(id: string, options?: RequestOptions): Promise<JsonValue>;
  getServices(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  getServiceById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateService(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getItemLists(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addItemList(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteItemSet(id: string, options?: RequestOptions): Promise<JsonValue>;
  getItemListById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateItemList(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getItemListIdsById(id: string, options?: RequestOptions): Promise<JsonValue>;
  addItemIdsList(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteItemIdFromItemList(id: string, itemId: string, options?: RequestOptions): Promise<JsonValue>;
  getSpotLists(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addSpotList(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteSpotList(id: string, options?: RequestOptions): Promise<JsonValue>;
  getSpotListById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateSpotList(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getSpotListIdsById(id: string, options?: RequestOptions): Promise<JsonValue>;
  addItemIdsSpotList(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteItemIdFromSpotList(id: string, itemId: string, options?: RequestOptions): Promise<JsonValue>;
  getSpots(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  getSpotById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateSpot(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getSpotSetsById(id: string, options?: RequestOptions): Promise<JsonValue>;
  addSpotSet(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getSpotSetById(id: string, setId: string, options?: RequestOptions): Promise<JsonValue>;
  updateSpotSet(id: string, setId: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getSpotsets(options?: RequestOptions): Promise<JsonValue>;
  addSpotset(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getSpotsetById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateSpotset(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getSubscriptions(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addSubscription(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteSubscription(id: string, options?: RequestOptions): Promise<JsonValue>;
  getSubscriptionById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateSubscription(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  getEventsForSubscriptionById(
    id: string,
    query?: FilterParams,
    options?: RequestOptions
  ): Promise<JsonValue>;
  getUsers(query?: FilterParams, options?: RequestOptions): Promise<JsonValue>;
  addUser(body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
  deleteUser(id: string, options?: RequestOptions): Promise<JsonValue>;
  getUserById(id: string, options?: RequestOptions): Promise<JsonValue>;
  updateUser(id: string, body: JsonValue, options?: RequestOptions): Promise<JsonValue>;
}

/**
 * Typed client for the Intellifi Brain Web API.
 *
 * @example
 * const client = new BrainClient({ apiKey: process.env.BRAIN_API_KEY });
 * const items = await client.getItems({ limit: 5 });
 */
export class BrainClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly sessionCookie: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly refreshFn: ((staleToken: string | undefined) => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private token: string | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? resolveServerUrl();
    this.apiKey = options.apiKey;
    this.sessionCookie = options.sessionCookie;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.token = options.token;
    this.refreshFn = options.refreshToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Current bearer token, if any. */
  get accessToken(): string | undefined {
    return this.token;
  }

  /**
   * Refresh the bearer token exactly once even when many requests race.
   * A caller holding an already-replaced token receives the fresh one.
   */
  async refreshAccessToken(staleToken?: string): Promise<string> {
    if (this.token !== undefined && this.token !== staleToken) {
      return this.token;
    }
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const refresh = this.refreshFn;
    if (refresh === undefined) {
      throw new ApiError("Unauthorized: no token refresher configured", 401, undefined);
    }
    const inFlight = (async (): Promise<string> => {
      try {
        const next = await refresh(staleToken);
        if (typeof next !== "string" || next.length === 0) {
          throw new ApiError("Unauthorized: token refresher returned an empty token", 401, undefined);
        }
        sanitizeHeaderValue(next);
        this.token = next;
        return next;
      } finally {
        this.refreshInFlight = null;
      }
    })();
    this.refreshInFlight = inFlight;
    return inFlight;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: FilterParams): URL {
    if (/^\/\//.test(path)) {
      throw new Error("Protocol-relative path rejected (SSRF blocked)");
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(path)) {
      throw new Error("Absolute URL path rejected (SSRF blocked)");
    }
    assertSafeRequestPath(path);
    assertSafeBaseUrl(this.baseUrl);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const root = new URL(base);
    if (url.origin !== root.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(root.pathname.replace(/\/$/, ""))) {
      throw new Error("URL path escape rejected (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Generic request by `(method, path template)` with optional path/query/body. */
  async call(method: string, pathTemplate: string, options: CallOptions = {}): Promise<unknown> {
    return this.request<unknown>(method.toUpperCase(), pathTemplate, options.query ?? {}, options);
  }

  /** Generic request by OpenAPI `operationId`. */
  async callOperation(operationId: string, options: CallOptions = {}): Promise<unknown> {
    const route = ROUTES.find((entry) => entry[0] === operationId);
    if (!route) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.call(route[1], route[2], options);
  }

  private buildHeaders(extra: Record<string, string> | undefined, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    if (token !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    if (this.sessionCookie !== undefined) {
      headers.set("Cookie", sanitizeHeaderValue(`brain.sid=${this.sessionCookie}`));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response | undefined, attempt: number): number {
    const retryAfter = parseRetryAfter(response?.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    query: FilterParams,
    options: CallOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, options.path);
    const url = this.buildUrl(path, query);
    if (options.body !== undefined) {
      assertSafeJson(options.body, "body");
    }
    let attempt = 0;
    let authRetried = false;

    for (;;) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const token = this.token;
      const secrets = [this.apiKey, this.sessionCookie, this.token, token];
      try {
        const headers = this.buildHeaders(options.headers, token);

        let body: string | FormData | undefined;
        if (options.form !== undefined) {
          body = options.form;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined && method !== "GET" && method !== "HEAD") {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshFn !== undefined && !authRetried) {
          authRetried = true;
          await this.refreshAccessToken(token);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          attempt += 1;
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof Error) {
          error.message = redactSecrets(error.message, secrets);
        }
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true) {
          throw error;
        }
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await sleep(this.backoff(attempt));
            attempt += 1;
            continue;
          }
          throw new TimeoutError(this.timeoutMs, method, path);
        }
        if (isRetryableNetworkError(error) && attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          attempt += 1;
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Arguments accepted by a generated convenience method. */
type MethodArgs = readonly unknown[];

/**
 * Install one typed convenience method per route on the client prototype.
 *
 * Argument order per route: path parameters (in template order), then an
 * optional query record for GET collections, then an optional JSON body (or
 * `FormData`) for body-carrying verbs, then the trailing request options.
 */
function installMethods(): void {
  const proto = BrainClient.prototype as unknown as Record<string, (...args: MethodArgs) => unknown>;
  for (const [operationId, method, template] of ROUTES) {
    const names = pathNames(template);
    const queryable = method === "GET" && !NO_QUERY.has(operationId);
    const bodyMethod = BODY_METHODS.has(method);
    proto[operationId] = function generated(this: BrainClient, ...args: MethodArgs): unknown {
      const path: PathParams = {};
      names.forEach((name, index) => {
        path[name] = args[index] as string;
      });
      let cursor = names.length;
      const options: CallOptions = { ...((args[cursor] ?? {}) as CallOptions), path };
      if (queryable) {
        const query = args[cursor] as FilterParams | undefined;
        cursor += 1;
        options.query = query;
        options.signal = (args[cursor] as RequestOptions | undefined)?.signal;
      }
      if (bodyMethod) {
        const payload = args[cursor];
        if (payload instanceof FormData) {
          options.form = payload;
        } else {
          options.body = payload as JsonValue;
        }
      }
      return this.call(method, template, options);
    };
  }
}

installMethods();

/** Convenience factory mirroring `new BrainClient(options)`. */
export function createClient(options: ClientOptions = {}): BrainClient {
  return new BrainClient(options);
}
