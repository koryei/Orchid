/**
 * Zero-dependency TypeScript SDK for the Turbine Labs API
 * (`apisguru-apis-turbinelabs.io-1.0-swagger`).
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
  { method: "GET", path: "/admin/user/self", operationId: "getSelfUser" },
  { method: "DELETE", path: "/admin/user/self/access_token/{access-token-key}", operationId: "deleteAccessToken" },
  { method: "GET", path: "/admin/user/self/access_tokens", operationId: "listAccessTokens" },
  { method: "POST", path: "/admin/user/self/access_tokens", operationId: "createAccessToken" },
  { method: "GET", path: "/changelog/adhoc", operationId: "queryChangelog" },
  { method: "GET", path: "/changelog/cluster-graph/{clusterKey}", operationId: "getClusterChangelog" },
  { method: "GET", path: "/changelog/domain-graph/{domainKey}", operationId: "getDomainChangelog" },
  { method: "GET", path: "/changelog/route-graph/{routeKey}", operationId: "getRouteChangelog" },
  { method: "GET", path: "/changelog/shared-rules-graph/{sharedRulesKey}", operationId: "getSharedRulesChangelog" },
  { method: "GET", path: "/changelog/zone/{zoneKey}", operationId: "getZoneChangelog" },
  { method: "GET", path: "/cluster", operationId: "listClusters" },
  { method: "POST", path: "/cluster", operationId: "createCluster" },
  { method: "DELETE", path: "/cluster/{clusterKey}", operationId: "deleteCluster" },
  { method: "GET", path: "/cluster/{clusterKey}", operationId: "getCluster" },
  { method: "PUT", path: "/cluster/{clusterKey}", operationId: "updateCluster" },
  { method: "POST", path: "/cluster/{clusterKey}/instances", operationId: "addClusterInstance" },
  {
    method: "DELETE",
    path: "/cluster/{clusterKey}/instances/{instanceIdentifier}",
    operationId: "removeClusterInstance",
  },
  { method: "GET", path: "/domain", operationId: "listDomains" },
  { method: "POST", path: "/domain", operationId: "createDomain" },
  { method: "DELETE", path: "/domain/{domainKey}", operationId: "deleteDomain" },
  { method: "GET", path: "/domain/{domainKey}", operationId: "getDomain" },
  { method: "GET", path: "/listener", operationId: "listListeners" },
  { method: "POST", path: "/listener", operationId: "createListener" },
  { method: "DELETE", path: "/listener/{listenerKey}", operationId: "deleteListener" },
  { method: "GET", path: "/listener/{listenerKey}", operationId: "getListener" },
  { method: "PUT", path: "/listener/{listenerKey}", operationId: "updateListener" },
  { method: "GET", path: "/proxy", operationId: "listProxies" },
  { method: "POST", path: "/proxy", operationId: "createProxy" },
  { method: "DELETE", path: "/proxy/{proxyKey}", operationId: "deleteProxy" },
  { method: "GET", path: "/proxy/{proxyKey}", operationId: "getProxy" },
  { method: "GET", path: "/route", operationId: "listRoutes" },
  { method: "POST", path: "/route", operationId: "createRoute" },
  { method: "DELETE", path: "/route/{routeKey}", operationId: "deleteRoute" },
  { method: "GET", path: "/route/{routeKey}", operationId: "getRoute" },
  { method: "PUT", path: "/route/{routeKey}", operationId: "updateRoute" },
  { method: "GET", path: "/shared_rules", operationId: "listSharedRules" },
  { method: "POST", path: "/shared_rules", operationId: "createSharedRules" },
  { method: "DELETE", path: "/shared_rules/{sharedRulesKey}", operationId: "deleteSharedRules" },
  { method: "GET", path: "/shared_rules/{sharedRulesKey}", operationId: "getSharedRules" },
  { method: "PUT", path: "/shared_rules/{sharedRulesKey}", operationId: "updateSharedRules" },
  { method: "GET", path: "/zone", operationId: "listZones" },
  { method: "POST", path: "/zone", operationId: "createZone" },
  { method: "DELETE", path: "/zone/{zoneKey}", operationId: "deleteZone" },
  { method: "GET", path: "/zone/{zoneKey}", operationId: "getZone" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON object exchanged with the API. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent as `Authorization: Token <apiKey>`. */
  apiKey?: string;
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
  readonly signal?: AbortSignal;
}

/** Low-level request descriptor accepted by {@link OrchidClient.call}. */
export interface RequestParams extends RequestOptions {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/** Pagination window shared by every changelog endpoint. */
export interface ChangelogQuery {
  readonly start?: number;
  readonly end?: number;
  readonly max_results?: number;
  readonly ref_id?: string;
  readonly direction?: "before" | "after";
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

const DEFAULT_BASE_URL = "https://api.turbinelabs.io/v1.0";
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

function changelogQuery(query: ChangelogQuery): Record<string, QueryValue> {
  return {
    start: query.start,
    end: query.end,
    max_results: query.max_results,
    ref_id: query.ref_id,
    direction: query.direction,
  };
}

/**
 * Typed client for the Turbine Labs API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TURBINE_TOKEN });
 * const zones = await client.listZones();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    query?: Record<string, QueryValue>,
    pathParams?: Record<string, PathValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(String(value)));
    }
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Missing path parameter for ${resolved}`);
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** Execute an arbitrary declared operation with full retry/timeout semantics. */
  call<T = JsonObject>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    return this.request<T>(method, path, params);
  }

  /** `GET /admin/user/self` */
  getSelfUser(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/admin/user/self", options);
  }

  /** `DELETE /admin/user/self/access_token/{access-token-key}` */
  deleteAccessToken(accessTokenKey: string, checksum: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/admin/user/self/access_token/{access-token-key}", {
      pathParams: { "access-token-key": accessTokenKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /admin/user/self/access_tokens` */
  listAccessTokens(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/admin/user/self/access_tokens", options);
  }

  /** `POST /admin/user/self/access_tokens` */
  createAccessToken(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/admin/user/self/access_tokens", { body, ...options });
  }

  /** `GET /changelog/adhoc` */
  queryChangelog(filter?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/changelog/adhoc", { query: { filter }, ...options });
  }

  /** `GET /changelog/cluster-graph/{clusterKey}` */
  getClusterChangelog(clusterKey: string, query: ChangelogQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/changelog/cluster-graph/{clusterKey}", {
      pathParams: { clusterKey },
      query: changelogQuery(query),
      ...options,
    });
  }

  /** `GET /changelog/domain-graph/{domainKey}` */
  getDomainChangelog(domainKey: string, query: ChangelogQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/changelog/domain-graph/{domainKey}", {
      pathParams: { domainKey },
      query: changelogQuery(query),
      ...options,
    });
  }

  /** `GET /changelog/route-graph/{routeKey}` */
  getRouteChangelog(routeKey: string, query: ChangelogQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/changelog/route-graph/{routeKey}", {
      pathParams: { routeKey },
      query: changelogQuery(query),
      ...options,
    });
  }

  /** `GET /changelog/shared-rules-graph/{sharedRulesKey}` */
  getSharedRulesChangelog(
    sharedRulesKey: string,
    query: ChangelogQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/changelog/shared-rules-graph/{sharedRulesKey}", {
      pathParams: { sharedRulesKey },
      query: changelogQuery(query),
      ...options,
    });
  }

  /** `GET /changelog/zone/{zoneKey}` */
  getZoneChangelog(zoneKey: string, query: ChangelogQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/changelog/zone/{zoneKey}", {
      pathParams: { zoneKey },
      query: changelogQuery(query),
      ...options,
    });
  }

  /** `GET /cluster` */
  listClusters(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/cluster", { query: { filters }, ...options });
  }

  /** `POST /cluster` */
  createCluster(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/cluster", { body, ...options });
  }

  /** `DELETE /cluster/{clusterKey}` */
  deleteCluster(clusterKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/cluster/{clusterKey}", {
      pathParams: { clusterKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /cluster/{clusterKey}` */
  getCluster(clusterKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/cluster/{clusterKey}", { pathParams: { clusterKey }, ...options });
  }

  /** `PUT /cluster/{clusterKey}` */
  updateCluster(clusterKey: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/cluster/{clusterKey}", { pathParams: { clusterKey }, body, ...options });
  }

  /** `POST /cluster/{clusterKey}/instances` */
  addClusterInstance(clusterKey: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/cluster/{clusterKey}/instances", {
      pathParams: { clusterKey },
      body,
      ...options,
    });
  }

  /** `DELETE /cluster/{clusterKey}/instances/{instanceIdentifier}` */
  removeClusterInstance(
    clusterKey: string,
    instanceIdentifier: string,
    checksum: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("DELETE", "/cluster/{clusterKey}/instances/{instanceIdentifier}", {
      pathParams: { clusterKey, instanceIdentifier },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /domain` */
  listDomains(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/domain", { query: { filters }, ...options });
  }

  /** `POST /domain` */
  createDomain(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/domain", { body, ...options });
  }

  /** `DELETE /domain/{domainKey}` */
  deleteDomain(domainKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/domain/{domainKey}", {
      pathParams: { domainKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /domain/{domainKey}` */
  getDomain(domainKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/domain/{domainKey}", { pathParams: { domainKey }, ...options });
  }

  /** `GET /listener` */
  listListeners(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/listener", { query: { filters }, ...options });
  }

  /** `POST /listener` */
  createListener(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/listener", { body, ...options });
  }

  /** `DELETE /listener/{listenerKey}` */
  deleteListener(listenerKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/listener/{listenerKey}", {
      pathParams: { listenerKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /listener/{listenerKey}` */
  getListener(listenerKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/listener/{listenerKey}", { pathParams: { listenerKey }, ...options });
  }

  /** `PUT /listener/{listenerKey}` */
  updateListener(listenerKey: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/listener/{listenerKey}", { pathParams: { listenerKey }, body, ...options });
  }

  /** `GET /proxy` */
  listProxies(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/proxy", { query: { filters }, ...options });
  }

  /** `POST /proxy` */
  createProxy(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/proxy", { body, ...options });
  }

  /** `DELETE /proxy/{proxyKey}` */
  deleteProxy(proxyKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/proxy/{proxyKey}", {
      pathParams: { proxyKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /proxy/{proxyKey}` */
  getProxy(proxyKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/proxy/{proxyKey}", { pathParams: { proxyKey }, ...options });
  }

  /** `GET /route` */
  listRoutes(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/route", { query: { filters }, ...options });
  }

  /** `POST /route` */
  createRoute(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/route", { body, ...options });
  }

  /** `DELETE /route/{routeKey}` */
  deleteRoute(routeKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/route/{routeKey}", {
      pathParams: { routeKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /route/{routeKey}` */
  getRoute(routeKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/route/{routeKey}", { pathParams: { routeKey }, ...options });
  }

  /** `PUT /route/{routeKey}` */
  updateRoute(routeKey: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/route/{routeKey}", { pathParams: { routeKey }, body, ...options });
  }

  /** `GET /shared_rules` */
  listSharedRules(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/shared_rules", { query: { filters }, ...options });
  }

  /** `POST /shared_rules` */
  createSharedRules(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/shared_rules", { body, ...options });
  }

  /** `DELETE /shared_rules/{sharedRulesKey}` */
  deleteSharedRules(sharedRulesKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/shared_rules/{sharedRulesKey}", {
      pathParams: { sharedRulesKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /shared_rules/{sharedRulesKey}` */
  getSharedRules(sharedRulesKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/shared_rules/{sharedRulesKey}", { pathParams: { sharedRulesKey }, ...options });
  }

  /** `PUT /shared_rules/{sharedRulesKey}` */
  updateSharedRules(sharedRulesKey: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/shared_rules/{sharedRulesKey}", {
      pathParams: { sharedRulesKey },
      body,
      ...options,
    });
  }

  /** `GET /zone` */
  listZones(filters?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/zone", { query: { filters }, ...options });
  }

  /** `POST /zone` */
  createZone(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/zone", { body, ...options });
  }

  /** `DELETE /zone/{zoneKey}` */
  deleteZone(zoneKey: string, checksum: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/zone/{zoneKey}", {
      pathParams: { zoneKey },
      query: { checksum },
      ...options,
    });
  }

  /** `GET /zone/{zoneKey}` */
  getZone(zoneKey: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/zone/{zoneKey}", { pathParams: { zoneKey }, ...options });
  }

  private async request<T>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(path, params.query, params.pathParams);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Token ${this.apiKey}`));
        }
        let payload: string | undefined;
        if (params.body !== undefined) {
          payload = JSON.stringify(params.body);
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
        params.signal?.removeEventListener("abort", forwardAbort);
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
