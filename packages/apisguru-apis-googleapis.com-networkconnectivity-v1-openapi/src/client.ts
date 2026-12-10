/**
 * Zero-dependency TypeScript SDK for the Google Network Connectivity API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link NetworkConnectivityClient}. */
export interface ClientOptions {
  /** API root; defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Common Google API query parameters available on every operation. */
export interface StandardQuery {
  /** Any additional query parameter by name. */
  [param: string]: QueryValue;
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: QueryValue;
  /** OAuth access token. */
  access_token?: QueryValue;
  /** Data format for response (`json`, `media`, `proto`). */
  alt?: QueryValue;
  /** JSONP callback. */
  callback?: QueryValue;
  /** Selector specifying which fields to include in a partial response. */
  fields?: QueryValue;
  /** API key. */
  key?: QueryValue;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: QueryValue;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: QueryValue;
  /** Quota-purpose arbitrary string. */
  quotaUser?: QueryValue;
  /** Upload protocol (`raw`, `multipart`). */
  upload_protocol?: QueryValue;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: QueryValue;
}

/** Pagination and filtering query parameters shared by list operations. */
export interface ListQuery extends StandardQuery {
  /** Maximum number of results to return per page. */
  pageSize?: QueryValue;
  /** Page token received from a previous list response. */
  pageToken?: QueryValue;
  /** Filter expression narrowing the results. */
  filter?: QueryValue;
  /** Sort order of the results. */
  orderBy?: QueryValue;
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

const DEFAULT_BASE_URL = "https://networkconnectivity.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate one path parameter. Google resource names are hierarchical
 * (`projects/p/locations/global/spokes/s`), so `/` separators are preserved
 * while empty, `.`, `..` segments, backslashes and control characters are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function applyQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Network Connectivity API.
 *
 * @example
 * const client = new NetworkConnectivityClient({ accessToken });
 * const spoke = await client.getSpoke("projects/p/locations/global/spokes/s");
 */
export class NetworkConnectivityClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query ?? {});
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

  /** `DELETE /v1/{name}` (`networkconnectivity.projects.locations.spokes.delete`). */
  deleteSpoke(
    name: string,
    query: StandardQuery & { requestId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, { ...options, query });
  }

  /** `GET /v1/{name}` (`networkconnectivity.projects.locations.spokes.get`). */
  getSpoke(name: string, query: StandardQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}", { name }, { ...options, query });
  }

  /** `PATCH /v1/{name}` (`networkconnectivity.projects.locations.spokes.patch`). */
  patchSpoke(
    name: string,
    body: unknown,
    query: StandardQuery & { requestId?: QueryValue; updateMask?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/{name}", { name }, { ...options, query, body });
  }

  /** `GET /v1/{name}/locations` (`networkconnectivity.projects.locations.list`). */
  listLocations(name: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/locations", { name }, { ...options, query });
  }

  /** `GET /v1/{name}/operations` (`networkconnectivity.projects.locations.operations.list`). */
  listOperations(name: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/operations", { name }, { ...options, query });
  }

  /** `POST /v1/{name}:acceptSpoke` (`networkconnectivity.projects.locations.global.hubs.acceptSpoke`). */
  acceptSpoke(
    name: string,
    body: unknown,
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:acceptSpoke", { name }, { ...options, query, body });
  }

  /** `POST /v1/{name}:cancel` (`networkconnectivity.projects.locations.operations.cancel`). */
  cancelOperation(
    name: string,
    body: unknown,
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, { ...options, query, body });
  }

  /** `GET /v1/{name}:listSpokes` (`networkconnectivity.projects.locations.global.hubs.listSpokes`). */
  listHubSpokes(
    name: string,
    query: ListQuery & { spokeLocations?: QueryValue; view?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}:listSpokes", { name }, { ...options, query });
  }

  /** `POST /v1/{name}:rejectSpoke` (`networkconnectivity.projects.locations.global.hubs.rejectSpoke`). */
  rejectSpoke(
    name: string,
    body: unknown,
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:rejectSpoke", { name }, { ...options, query, body });
  }

  /** `GET /v1/{parent}/groups` (`networkconnectivity.projects.locations.global.hubs.groups.list`). */
  listGroups(parent: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/groups", { parent }, { ...options, query });
  }

  /** `GET /v1/{parent}/hubs` (`networkconnectivity.projects.locations.global.hubs.list`). */
  listHubs(parent: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/hubs", { parent }, { ...options, query });
  }

  /** `POST /v1/{parent}/hubs` (`networkconnectivity.projects.locations.global.hubs.create`). */
  createHub(
    parent: string,
    body: unknown,
    query: StandardQuery & { hubId?: QueryValue; requestId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/hubs", { parent }, { ...options, query, body });
  }

  /** `GET /v1/{parent}/internalRanges` (`networkconnectivity.projects.locations.internalRanges.list`). */
  listInternalRanges(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/internalRanges", { parent }, { ...options, query });
  }

  /** `POST /v1/{parent}/internalRanges` (`networkconnectivity.projects.locations.internalRanges.create`). */
  createInternalRange(
    parent: string,
    body: unknown,
    query: StandardQuery & { internalRangeId?: QueryValue; requestId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/internalRanges",
      { parent },
      { ...options, query, body }
    );
  }

  /** `GET /v1/{parent}/policyBasedRoutes` (`networkconnectivity.projects.locations.global.policyBasedRoutes.list`). */
  listPolicyBasedRoutes(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/policyBasedRoutes", { parent }, { ...options, query });
  }

  /** `POST /v1/{parent}/policyBasedRoutes` (`networkconnectivity.projects.locations.global.policyBasedRoutes.create`). */
  createPolicyBasedRoute(
    parent: string,
    body: unknown,
    query: StandardQuery & { policyBasedRouteId?: QueryValue; requestId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/policyBasedRoutes",
      { parent },
      { ...options, query, body }
    );
  }

  /** `GET /v1/{parent}/routeTables` (`networkconnectivity.projects.locations.global.hubs.routeTables.list`). */
  listRouteTables(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/routeTables", { parent }, { ...options, query });
  }

  /** `GET /v1/{parent}/routes` (`networkconnectivity.projects.locations.global.hubs.routeTables.routes.list`). */
  listRoutes(parent: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/routes", { parent }, { ...options, query });
  }

  /** `GET /v1/{parent}/serviceClasses` (`networkconnectivity.projects.locations.serviceClasses.list`). */
  listServiceClasses(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/serviceClasses", { parent }, { ...options, query });
  }

  /** `GET /v1/{parent}/serviceConnectionMaps` (`networkconnectivity.projects.locations.serviceConnectionMaps.list`). */
  listServiceConnectionMaps(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/serviceConnectionMaps",
      { parent },
      { ...options, query }
    );
  }

  /** `POST /v1/{parent}/serviceConnectionMaps` (`networkconnectivity.projects.locations.serviceConnectionMaps.create`). */
  createServiceConnectionMap(
    parent: string,
    body: unknown,
    query: StandardQuery & { requestId?: QueryValue; serviceConnectionMapId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/serviceConnectionMaps",
      { parent },
      { ...options, query, body }
    );
  }

  /** `GET /v1/{parent}/serviceConnectionPolicies` (`networkconnectivity.projects.locations.serviceConnectionPolicies.list`). */
  listServiceConnectionPolicies(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/serviceConnectionPolicies",
      { parent },
      { ...options, query }
    );
  }

  /** `POST /v1/{parent}/serviceConnectionPolicies` (`networkconnectivity.projects.locations.serviceConnectionPolicies.create`). */
  createServiceConnectionPolicy(
    parent: string,
    body: unknown,
    query: StandardQuery & { requestId?: QueryValue; serviceConnectionPolicyId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/serviceConnectionPolicies",
      { parent },
      { ...options, query, body }
    );
  }

  /** `GET /v1/{parent}/serviceConnectionTokens` (`networkconnectivity.projects.locations.serviceConnectionTokens.list`). */
  listServiceConnectionTokens(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/serviceConnectionTokens",
      { parent },
      { ...options, query }
    );
  }

  /** `POST /v1/{parent}/serviceConnectionTokens` (`networkconnectivity.projects.locations.serviceConnectionTokens.create`). */
  createServiceConnectionToken(
    parent: string,
    body: unknown,
    query: StandardQuery & { requestId?: QueryValue; serviceConnectionTokenId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/serviceConnectionTokens",
      { parent },
      { ...options, query, body }
    );
  }

  /** `GET /v1/{parent}/spokes` (`networkconnectivity.projects.locations.spokes.list`). */
  listSpokes(parent: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/spokes", { parent }, { ...options, query });
  }

  /** `POST /v1/{parent}/spokes` (`networkconnectivity.projects.locations.spokes.create`). */
  createSpoke(
    parent: string,
    body: unknown,
    query: StandardQuery & { requestId?: QueryValue; spokeId?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/spokes", { parent }, { ...options, query, body });
  }

  /** `GET /v1/{resource}:getIamPolicy` (`networkconnectivity.projects.locations.spokes.getIamPolicy`). */
  getIamPolicy(
    resource: string,
    query: StandardQuery & { "options.requestedPolicyVersion"?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{resource}:getIamPolicy", { resource }, { ...options, query });
  }

  /** `POST /v1/{resource}:setIamPolicy` (`networkconnectivity.projects.locations.spokes.setIamPolicy`). */
  setIamPolicy(
    resource: string,
    body: unknown,
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      { ...options, query, body }
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` (`networkconnectivity.projects.locations.spokes.testIamPermissions`). */
  testIamPermissions(
    resource: string,
    body: unknown,
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      { ...options, query, body }
    );
  }
}

/** Convenience factory mirroring `new NetworkConnectivityClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkConnectivityClient {
  return new NetworkConnectivityClient(options);
}
