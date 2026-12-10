/**
 * Zero-dependency TypeScript SDK for the Request Baskets API
 * (`apisguru-apis-rbaskets.in-1.0.0-swagger`).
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
  { method: "GET", path: "/api/baskets", operationId: "getBaskets" },
  { method: "DELETE", path: "/api/baskets/{name}", operationId: "deleteBasket" },
  { method: "GET", path: "/api/baskets/{name}", operationId: "getBasketSettings" },
  { method: "POST", path: "/api/baskets/{name}", operationId: "createBasket" },
  { method: "PUT", path: "/api/baskets/{name}", operationId: "updateBasketSettings" },
  { method: "DELETE", path: "/api/baskets/{name}/requests", operationId: "deleteBasketRequests" },
  { method: "GET", path: "/api/baskets/{name}/requests", operationId: "getBasketRequests" },
  { method: "GET", path: "/api/baskets/{name}/responses/{method}", operationId: "getBasketResponse" },
  { method: "PUT", path: "/api/baskets/{name}/responses/{method}", operationId: "updateBasketResponse" },
  { method: "GET", path: "/api/stats", operationId: "getStats" },
  { method: "GET", path: "/api/version", operationId: "getVersion" },
  { method: "GET", path: "/baskets", operationId: "getBasketsLegacy" },
  { method: "DELETE", path: "/baskets/{name}", operationId: "deleteBasketLegacy" },
  { method: "GET", path: "/baskets/{name}", operationId: "getBasketSettingsLegacy" },
  { method: "POST", path: "/baskets/{name}", operationId: "createBasketLegacy" },
  { method: "PUT", path: "/baskets/{name}", operationId: "updateBasketSettingsLegacy" },
  { method: "DELETE", path: "/baskets/{name}/requests", operationId: "deleteBasketRequestsLegacy" },
  { method: "GET", path: "/baskets/{name}/requests", operationId: "getBasketRequestsLegacy" },
  { method: "GET", path: "/baskets/{name}/responses/{method}", operationId: "getBasketResponseLegacy" },
  { method: "PUT", path: "/baskets/{name}/responses/{method}", operationId: "updateBasketResponseLegacy" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of HTTP header names to their values. */
export type HeaderMap = Record<string, readonly string[]>;

/** Basket configuration document. */
export interface BasketConfig {
  capacity?: number;
  expand_path?: boolean;
  forward_url?: string;
  insecure_tls?: boolean;
  proxy_response?: boolean;
}

/** Configured basket response document. */
export interface BasketResponse {
  body?: string;
  headers?: HeaderMap;
  is_template?: boolean;
  status?: number;
}

/** Secure token generated for a newly created basket. */
export interface BasketToken {
  token: string;
}

/** Page of basket names. */
export interface BasketList {
  count?: number;
  has_more: boolean;
  names: readonly string[];
}

/** One collected HTTP request held by a basket. */
export interface CollectedRequest {
  body?: string;
  content_length?: number;
  date?: number;
  headers?: HeaderMap;
  method?: string;
  path?: string;
  query?: string;
}

/** Page of collected requests. */
export interface RequestList {
  count?: number;
  has_more: boolean;
  requests: readonly CollectedRequest[];
  total_count?: number;
}

/** Aggregate information about one basket. */
export interface BasketInfo {
  last_request_date?: number;
  name?: string;
  requests_count?: number;
  requests_total_count?: number;
}

/** Service-wide statistics. */
export interface ServiceStats {
  avg_basket_size?: number;
  baskets_count?: number;
  empty_baskets_count?: number;
  max_basket_size?: number;
  requests_count?: number;
  requests_total_count?: number;
  top_baskets_recent?: readonly BasketInfo[];
  top_baskets_size?: readonly BasketInfo[];
}

/** Service version information. */
export interface VersionInfo {
  commit?: string;
  commit_short?: string;
  name?: string;
  source_code?: string;
  version?: string;
}

/** HTTP method a basket response can be configured for. */
export type ConfiguredMethod =
  | "GET"
  | "HEAD"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "CONNECT"
  | "OPTIONS"
  | "TRACE";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Master token authorizing service-wide operations. */
  masterToken?: string;
  /** Token of the basket authorizing basket-scoped operations. */
  basketToken?: string;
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
  /** Token overriding the client-level credentials for this call. */
  token?: string;
}

/** Pagination and filtering for basket listings. */
export interface ListParams {
  max?: number;
  skip?: number;
  q?: string;
}

/** Pagination and filtering for collected requests. */
export interface RequestListParams extends ListParams {
  /** What the query filter searches in; default `any`. */
  in?: "any" | "body" | "query" | "headers";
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

const DEFAULT_BASE_URL = "https://rbaskets.in";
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

function substitutePath(path: string, params: Record<string, string | number>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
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

interface SendOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

/**
 * Typed client for the Request Baskets API.
 *
 * @example
 * const client = new OrchidClient({ masterToken: "master" });
 * const baskets = await client.listBaskets({ max: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly masterToken: string | undefined;
  private readonly basketToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.masterToken = options.masterToken;
    this.basketToken = options.basketToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = substitutePath(path, pathParams);
    const basePath = base.pathname.replace(/\/+$/, "");
    const suffix = relative.startsWith("/") ? relative : `/${relative}`;
    const url = new URL(`${base.origin}${basePath}${suffix}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/baskets` — list basket names (master token). */
  async listBaskets(params: ListParams = {}, options: RequestOptions = {}): Promise<BasketList | undefined> {
    return this.send<BasketList>("GET", "/api/baskets", {
      query: { max: params.max, skip: params.skip, q: params.q },
      token: options.token ?? this.masterToken,
      signal: options.signal,
    });
  }

  /** `GET /api/baskets/{name}` — read basket configuration. */
  async getBasket(name: string, options: RequestOptions = {}): Promise<BasketConfig | undefined> {
    return this.send<BasketConfig>("GET", "/api/baskets/{name}", {
      pathParams: { name },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `POST /api/baskets/{name}` — create a basket. */
  async createBasket(
    name: string,
    config: BasketConfig = {},
    options: RequestOptions = {}
  ): Promise<BasketToken | undefined> {
    return this.send<BasketToken>("POST", "/api/baskets/{name}", {
      pathParams: { name },
      body: config,
      token: options.token,
      signal: options.signal,
    });
  }

  /** `PUT /api/baskets/{name}` — update basket configuration. */
  async updateBasket(
    name: string,
    config: BasketConfig,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>("PUT", "/api/baskets/{name}", {
      pathParams: { name },
      body: config,
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `DELETE /api/baskets/{name}` — delete the basket and its requests. */
  async deleteBasket(name: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", "/api/baskets/{name}", {
      pathParams: { name },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `GET /api/baskets/{name}/requests` — list collected requests. */
  async listRequests(
    name: string,
    params: RequestListParams = {},
    options: RequestOptions = {}
  ): Promise<RequestList | undefined> {
    return this.send<RequestList>("GET", "/api/baskets/{name}/requests", {
      pathParams: { name },
      query: { max: params.max, skip: params.skip, q: params.q, in: params.in },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `DELETE /api/baskets/{name}/requests` — drop all collected requests. */
  async clearRequests(name: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", "/api/baskets/{name}/requests", {
      pathParams: { name },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `GET /api/baskets/{name}/responses/{method}` — read a configured response. */
  async getResponse(
    name: string,
    method: ConfiguredMethod,
    options: RequestOptions = {}
  ): Promise<BasketResponse | undefined> {
    return this.send<BasketResponse>("GET", "/api/baskets/{name}/responses/{method}", {
      pathParams: { name, method },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `PUT /api/baskets/{name}/responses/{method}` — configure a response. */
  async updateResponse(
    name: string,
    method: ConfiguredMethod,
    response: BasketResponse,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>("PUT", "/api/baskets/{name}/responses/{method}", {
      pathParams: { name, method },
      body: response,
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `GET /api/stats` — service statistics (master token). */
  async getStats(params: { max?: number } = {}, options: RequestOptions = {}): Promise<ServiceStats | undefined> {
    return this.send<ServiceStats>("GET", "/api/stats", {
      query: { max: params.max },
      token: options.token ?? this.masterToken,
      signal: options.signal,
    });
  }

  /** `GET /api/version` — service version. */
  async getVersion(options: RequestOptions = {}): Promise<VersionInfo | undefined> {
    return this.send<VersionInfo>("GET", "/api/version", { signal: options.signal });
  }

  /** `GET /baskets` — deprecated alias of `GET /api/baskets`. */
  async listBasketsLegacy(params: ListParams = {}, options: RequestOptions = {}): Promise<BasketList | undefined> {
    return this.send<BasketList>("GET", "/baskets", {
      query: { max: params.max, skip: params.skip, q: params.q },
      token: options.token ?? this.masterToken,
      signal: options.signal,
    });
  }

  /** `GET /baskets/{name}` — deprecated alias of `GET /api/baskets/{name}`. */
  async getBasketLegacy(name: string, options: RequestOptions = {}): Promise<BasketConfig | undefined> {
    return this.send<BasketConfig>("GET", "/baskets/{name}", {
      pathParams: { name },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `POST /baskets/{name}` — deprecated alias of `POST /api/baskets/{name}`. */
  async createBasketLegacy(
    name: string,
    config: BasketConfig = {},
    options: RequestOptions = {}
  ): Promise<BasketToken | undefined> {
    return this.send<BasketToken>("POST", "/baskets/{name}", {
      pathParams: { name },
      body: config,
      token: options.token,
      signal: options.signal,
    });
  }

  /** `PUT /baskets/{name}` — deprecated alias of `PUT /api/baskets/{name}`. */
  async updateBasketLegacy(
    name: string,
    config: BasketConfig,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>("PUT", "/baskets/{name}", {
      pathParams: { name },
      body: config,
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `DELETE /baskets/{name}` — deprecated alias of `DELETE /api/baskets/{name}`. */
  async deleteBasketLegacy(name: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", "/baskets/{name}", {
      pathParams: { name },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `GET /baskets/{name}/requests` — deprecated alias of the requests listing. */
  async listRequestsLegacy(
    name: string,
    params: RequestListParams = {},
    options: RequestOptions = {}
  ): Promise<RequestList | undefined> {
    return this.send<RequestList>("GET", "/baskets/{name}/requests", {
      pathParams: { name },
      query: { max: params.max, skip: params.skip, q: params.q, in: params.in },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `DELETE /baskets/{name}/requests` — deprecated alias of the requests purge. */
  async clearRequestsLegacy(name: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>("DELETE", "/baskets/{name}/requests", {
      pathParams: { name },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `GET /baskets/{name}/responses/{method}` — deprecated alias of the response read. */
  async getResponseLegacy(
    name: string,
    method: ConfiguredMethod,
    options: RequestOptions = {}
  ): Promise<BasketResponse | undefined> {
    return this.send<BasketResponse>("GET", "/baskets/{name}/responses/{method}", {
      pathParams: { name, method },
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  /** `PUT /baskets/{name}/responses/{method}` — deprecated alias of the response write. */
  async updateResponseLegacy(
    name: string,
    method: ConfiguredMethod,
    response: BasketResponse,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>("PUT", "/baskets/{name}/responses/{method}", {
      pathParams: { name, method },
      body: response,
      token: options.token ?? this.basketToken,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, opts: SendOptions): Promise<T> {
    const url = this.buildUrl(path, opts.pathParams, opts.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (opts.token) {
          headers.set("Authorization", sanitizeHeaderValue(opts.token));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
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
        opts.signal?.removeEventListener("abort", forwardAbort);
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
