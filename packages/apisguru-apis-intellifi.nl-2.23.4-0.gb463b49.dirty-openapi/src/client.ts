/**
 * Zero-dependency TypeScript SDK for the Intellifi Brain Web API
 * (`apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/authinfo", operationId: "getAuthinfo" },
  { method: "GET", path: "/blobs", operationId: "getBlobs" },
  { method: "POST", path: "/blobs", operationId: "addBlob" },
  { method: "DELETE", path: "/blobs/{id}", operationId: "deleteBlob" },
  { method: "GET", path: "/blobs/{id}", operationId: "getBlobMetadataById" },
  { method: "GET", path: "/blobs/{id}/download/{filename}", operationId: "getBlobById" },
  { method: "POST", path: "/blobs/{id}/upload", operationId: "uploadBlobById" },
  { method: "GET", path: "/events", operationId: "getEvents" },
  { method: "GET", path: "/events/{id}", operationId: "getEventById" },
  { method: "GET", path: "/items", operationId: "getItems" },
  { method: "POST", path: "/items", operationId: "addItem" },
  { method: "DELETE", path: "/items/{id}", operationId: "deleteItem" },
  { method: "GET", path: "/items/{id}", operationId: "getItemById" },
  { method: "PUT", path: "/items/{id}", operationId: "updateItem" },
  { method: "GET", path: "/keys", operationId: "getKeys" },
  { method: "POST", path: "/keys", operationId: "addKey" },
  { method: "DELETE", path: "/keys/{id}", operationId: "deleteKey" },
  { method: "GET", path: "/keys/{id}", operationId: "getKeyById" },
  { method: "PUT", path: "/keys/{id}", operationId: "updateKey" },
  { method: "GET", path: "/kvpairs", operationId: "getKvPairs" },
  { method: "POST", path: "/kvpairs", operationId: "addKvPairs" },
  { method: "DELETE", path: "/kvpairs/{id}", operationId: "deleteKvPair" },
  { method: "GET", path: "/kvpairs/{id}", operationId: "getKvPairsById" },
  { method: "PUT", path: "/kvpairs/{id}", operationId: "updateKvPair" },
  { method: "GET", path: "/locationrules", operationId: "getLocationRules" },
  { method: "POST", path: "/locationrules", operationId: "addLocationRule" },
  { method: "DELETE", path: "/locationrules/{id}", operationId: "deleteLocationRule" },
  { method: "GET", path: "/locationrules/{id}", operationId: "getLocationRuleById" },
  { method: "PUT", path: "/locationrules/{id}", operationId: "updateLocationRule" },
  { method: "GET", path: "/locations", operationId: "getLocations" },
  { method: "POST", path: "/locations", operationId: "addLocation" },
  { method: "DELETE", path: "/locations/{id}", operationId: "deleteLocation" },
  { method: "GET", path: "/locations/{id}", operationId: "getLocationById" },
  { method: "PUT", path: "/locations/{id}", operationId: "updateLocation" },
  { method: "GET", path: "/presences", operationId: "getPresences" },
  { method: "GET", path: "/presences/{id}", operationId: "getPresenceById" },
  { method: "GET", path: "/services", operationId: "getServices" },
  { method: "GET", path: "/services/{id}", operationId: "getServiceById" },
  { method: "PUT", path: "/services/{id}", operationId: "updateService" },
  { method: "GET", path: "/sets/itemlists", operationId: "getItemLists" },
  { method: "POST", path: "/sets/itemlists", operationId: "addItemList" },
  { method: "DELETE", path: "/sets/itemlists/{id}", operationId: "deleteItemSet" },
  { method: "GET", path: "/sets/itemlists/{id}", operationId: "getItemListById" },
  { method: "PUT", path: "/sets/itemlists/{id}", operationId: "updateItemList" },
  { method: "GET", path: "/sets/itemlists/{id}/ids", operationId: "getItemListIdsById" },
  { method: "POST", path: "/sets/itemlists/{id}/ids", operationId: "addItemIdsList" },
  {
    method: "DELETE",
    path: "/sets/itemlists/{id}/ids/{itemId}",
    operationId: "deleteItemIdFromItemList",
  },
  { method: "GET", path: "/sets/spotlists", operationId: "getSpotLists" },
  { method: "POST", path: "/sets/spotlists", operationId: "addSpotList" },
  { method: "DELETE", path: "/sets/spotlists/{id}", operationId: "deleteSpotList" },
  { method: "GET", path: "/sets/spotlists/{id}", operationId: "getSpotListById" },
  { method: "PUT", path: "/sets/spotlists/{id}", operationId: "updateSpotList" },
  { method: "GET", path: "/sets/spotlists/{id}/ids", operationId: "getSpotListIdsById" },
  { method: "POST", path: "/sets/spotlists/{id}/ids", operationId: "addItemIdsSpotList" },
  {
    method: "DELETE",
    path: "/sets/spotlists/{id}/ids/{itemId}",
    operationId: "deleteItemIdFromSpotList",
  },
  { method: "GET", path: "/spots", operationId: "getSpots" },
  { method: "GET", path: "/spots/{id}", operationId: "getSpotById" },
  { method: "PUT", path: "/spots/{id}", operationId: "updateSpot" },
  { method: "GET", path: "/spots/{id}/sets", operationId: "getSpotSetsById" },
  { method: "POST", path: "/spots/{id}/sets", operationId: "addSpotSet" },
  { method: "GET", path: "/spots/{id}/sets/{setId}", operationId: "getSpotSetById" },
  { method: "PUT", path: "/spots/{id}/sets/{setId}", operationId: "updateSpotSet" },
  { method: "GET", path: "/spotsets", operationId: "getSpotsets" },
  { method: "POST", path: "/spotsets", operationId: "addSpotset" },
  { method: "GET", path: "/spotsets/{id}", operationId: "getSpotsetById" },
  { method: "PUT", path: "/spotsets/{id}", operationId: "updateSpotset" },
  { method: "GET", path: "/subscriptions", operationId: "getSubscriptions" },
  { method: "POST", path: "/subscriptions", operationId: "addSubscription" },
  { method: "DELETE", path: "/subscriptions/{id}", operationId: "deleteSubscription" },
  { method: "GET", path: "/subscriptions/{id}", operationId: "getSubscriptionById" },
  { method: "PUT", path: "/subscriptions/{id}", operationId: "updateSubscription" },
  { method: "GET", path: "/subscriptions/{id}/events", operationId: "getEventsForSubscriptionById" },
  { method: "GET", path: "/users", operationId: "getUsers" },
  { method: "POST", path: "/users", operationId: "addUser" },
  { method: "DELETE", path: "/users/{id}", operationId: "deleteUser" },
  { method: "GET", path: "/users/{id}", operationId: "getUserById" },
  { method: "PUT", path: "/users/{id}", operationId: "updateUser" },
];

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
    const origin = new URL(base).origin;
    if (url.origin !== origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(new URL(base).pathname.replace(/\/$/, ""))) {
      throw new Error("URL path escape rejected (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /authinfo` — information about the current authentication. */
  async getAuthinfo(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/authinfo", {}, options);
  }

  /** `GET /blobs` — every binary large object (blob). */
  async getBlobs(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/blobs", query, options);
  }

  /** `POST /blobs` — create blob metadata. */
  async addBlob(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/blobs", {}, { ...options, body });
  }

  /** `DELETE /blobs/{id}` — delete a blob. */
  async deleteBlob(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/blobs/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /blobs/{id}` — blob metadata. */
  async getBlobMetadataById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/blobs/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /blobs/{id}/download/{filename}` — download the stored blob. */
  async getBlobById(id: string, filename: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/blobs/{id}/download/{filename}", {}, {
      ...options,
      path: { id, filename },
    });
  }

  /** `POST /blobs/{id}/upload` — upload blob content as multipart form data. */
  async uploadBlobById(id: string, form: FormData, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/blobs/{id}/upload", {}, {
      ...options,
      path: { id },
      form,
    });
  }

  /** `GET /events` — every event. */
  async getEvents(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/events", query, options);
  }

  /** `GET /events/{id}` — a single event. */
  async getEventById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/events/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /items` — every item. */
  async getItems(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/items", query, options);
  }

  /** `POST /items` — create an item. */
  async addItem(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/items", {}, { ...options, body });
  }

  /** `DELETE /items/{id}` — delete an item. */
  async deleteItem(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/items/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /items/{id}` — a single item. */
  async getItemById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/items/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /items/{id}` — update an item. */
  async updateItem(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/items/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /keys` — every API key (administrative session only). */
  async getKeys(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/keys", query, options);
  }

  /** `POST /keys` — create an API key (administrative session only). */
  async addKey(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/keys", {}, { ...options, body });
  }

  /** `DELETE /keys/{id}` — delete an API key. */
  async deleteKey(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/keys/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /keys/{id}` — a single API key. */
  async getKeyById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/keys/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /keys/{id}` — update an API key. */
  async updateKey(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/keys/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /kvpairs` — every key-value pair. */
  async getKvPairs(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/kvpairs", query, options);
  }

  /** `POST /kvpairs` — create a key-value pair. */
  async addKvPairs(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/kvpairs", {}, { ...options, body });
  }

  /** `DELETE /kvpairs/{id}` — delete a key-value pair. */
  async deleteKvPair(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/kvpairs/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /kvpairs/{id}` — a single key-value pair. */
  async getKvPairsById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/kvpairs/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /kvpairs/{id}` — update a key-value pair. */
  async updateKvPair(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/kvpairs/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /locationrules` — every location rule. */
  async getLocationRules(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/locationrules", query, options);
  }

  /** `POST /locationrules` — create a location rule. */
  async addLocationRule(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/locationrules", {}, { ...options, body });
  }

  /** `DELETE /locationrules/{id}` — delete a location rule. */
  async deleteLocationRule(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/locationrules/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /locationrules/{id}` — a single location rule. */
  async getLocationRuleById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/locationrules/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /locationrules/{id}` — update a location rule. */
  async updateLocationRule(
    id: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/locationrules/{id}", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `GET /locations` — every location. */
  async getLocations(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/locations", query, options);
  }

  /** `POST /locations` — create a location. */
  async addLocation(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/locations", {}, { ...options, body });
  }

  /** `DELETE /locations/{id}` — delete a location. */
  async deleteLocation(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/locations/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /locations/{id}` — a single location. */
  async getLocationById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/locations/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /locations/{id}` — update a location. */
  async updateLocation(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/locations/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /presences` — every presence. */
  async getPresences(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/presences", query, options);
  }

  /** `GET /presences/{id}` — a single presence. */
  async getPresenceById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/presences/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /services` — every service. */
  async getServices(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/services", query, options);
  }

  /** `GET /services/{id}` — a single service. */
  async getServiceById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/services/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /services/{id}` — update a service. */
  async updateService(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/services/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /sets/itemlists` — every item list. */
  async getItemLists(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sets/itemlists", query, options);
  }

  /** `POST /sets/itemlists` — create an item list. */
  async addItemList(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/sets/itemlists", {}, { ...options, body });
  }

  /** `DELETE /sets/itemlists/{id}` — delete an item list. */
  async deleteItemSet(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/sets/itemlists/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /sets/itemlists/{id}` — a single item list. */
  async getItemListById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sets/itemlists/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /sets/itemlists/{id}` — update an item list. */
  async updateItemList(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/sets/itemlists/{id}", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `GET /sets/itemlists/{id}/ids` — item ids of an item list. */
  async getItemListIdsById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sets/itemlists/{id}/ids", {}, {
      ...options,
      path: { id },
    });
  }

  /** `POST /sets/itemlists/{id}/ids` — add items to an item list. */
  async addItemIdsList(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/sets/itemlists/{id}/ids", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `DELETE /sets/itemlists/{id}/ids/{itemId}` — remove an item from an item list. */
  async deleteItemIdFromItemList(
    id: string,
    itemId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/sets/itemlists/{id}/ids/{itemId}", {}, {
      ...options,
      path: { id, itemId },
    });
  }

  /** `GET /sets/spotlists` — every spot list. */
  async getSpotLists(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sets/spotlists", query, options);
  }

  /** `POST /sets/spotlists` — create a spot list. */
  async addSpotList(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/sets/spotlists", {}, { ...options, body });
  }

  /** `DELETE /sets/spotlists/{id}` — delete a spot list. */
  async deleteSpotList(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/sets/spotlists/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /sets/spotlists/{id}` — a single spot list. */
  async getSpotListById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sets/spotlists/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /sets/spotlists/{id}` — update a spot list. */
  async updateSpotList(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/sets/spotlists/{id}", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `GET /sets/spotlists/{id}/ids` — spot ids of a spot list. */
  async getSpotListIdsById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sets/spotlists/{id}/ids", {}, {
      ...options,
      path: { id },
    });
  }

  /** `POST /sets/spotlists/{id}/ids` — add spots to a spot list. */
  async addItemIdsSpotList(
    id: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/sets/spotlists/{id}/ids", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `DELETE /sets/spotlists/{id}/ids/{itemId}` — remove a spot from a spot list. */
  async deleteItemIdFromSpotList(
    id: string,
    itemId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/sets/spotlists/{id}/ids/{itemId}", {}, {
      ...options,
      path: { id, itemId },
    });
  }

  /** `GET /spots` — every spot. */
  async getSpots(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/spots", query, options);
  }

  /** `GET /spots/{id}` — a single spot. */
  async getSpotById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/spots/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /spots/{id}` — update a spot. */
  async updateSpot(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/spots/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /spots/{id}/sets` — spot sets of a spot. */
  async getSpotSetsById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/spots/{id}/sets", {}, { ...options, path: { id } });
  }

  /** `POST /spots/{id}/sets` — create a spot set. */
  async addSpotSet(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/spots/{id}/sets", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `GET /spots/{id}/sets/{setId}` — a single spot set. */
  async getSpotSetById(id: string, setId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/spots/{id}/sets/{setId}", {}, {
      ...options,
      path: { id, setId },
    });
  }

  /** `PUT /spots/{id}/sets/{setId}` — update a spot set. */
  async updateSpotSet(
    id: string,
    setId: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/spots/{id}/sets/{setId}", {}, {
      ...options,
      path: { id, setId },
      body,
    });
  }

  /** `GET /spotsets` — every spot set. */
  async getSpotsets(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/spotsets", {}, options);
  }

  /** `POST /spotsets` — create a spot set. */
  async addSpotset(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/spotsets", {}, { ...options, body });
  }

  /** `GET /spotsets/{id}` — a single spot set. */
  async getSpotsetById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/spotsets/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /spotsets/{id}` — update a spot set. */
  async updateSpotset(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/spotsets/{id}", {}, { ...options, path: { id }, body });
  }

  /** `GET /subscriptions` — every event subscription. */
  async getSubscriptions(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/subscriptions", query, options);
  }

  /** `POST /subscriptions` — create an event subscription. */
  async addSubscription(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions", {}, { ...options, body });
  }

  /** `DELETE /subscriptions/{id}` — delete an event subscription. */
  async deleteSubscription(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/subscriptions/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /subscriptions/{id}` — a single event subscription. */
  async getSubscriptionById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/subscriptions/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /subscriptions/{id}` — update an event subscription. */
  async updateSubscription(
    id: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/subscriptions/{id}", {}, {
      ...options,
      path: { id },
      body,
    });
  }

  /** `GET /subscriptions/{id}/events` — events captured by a subscription. */
  async getEventsForSubscriptionById(
    id: string,
    query: FilterParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/subscriptions/{id}/events", query, {
      ...options,
      path: { id },
    });
  }

  /** `GET /users` — every user account (administrative session only). */
  async getUsers(query: FilterParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/users", query, options);
  }

  /** `POST /users` — create a user account (administrative session only). */
  async addUser(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/users", {}, { ...options, body });
  }

  /** `DELETE /users/{id}` — delete a user account. */
  async deleteUser(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", "/users/{id}", {}, { ...options, path: { id } });
  }

  /** `GET /users/{id}` — a single user account. */
  async getUserById(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/users/{id}", {}, { ...options, path: { id } });
  }

  /** `PUT /users/{id}` — update a user account. */
  async updateUser(id: string, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/users/{id}", {}, { ...options, path: { id }, body });
  }

  /** Generic request by `(method, path template)` with optional path/query/body. */
  async call(method: string, pathTemplate: string, options: CallOptions = {}): Promise<unknown> {
    return this.request<unknown>(method.toUpperCase(), pathTemplate, options.query ?? {}, options);
  }

  /** Generic request by OpenAPI `operationId`. */
  async callOperation(operationId: string, options: CallOptions = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.call(endpoint.method, endpoint.path, options);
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

/** Convenience factory mirroring `new BrainClient(options)`. */
export function createClient(options: ClientOptions = {}): BrainClient {
  return new BrainClient(options);
}
