/**
 * Zero-dependency TypeScript SDK for The Noun Project API
 * (`apisguru-apis-thenounproject.com-1.0.0-swagger`).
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
  { method: "GET", path: "/collection/{id}", operationId: "getCollectionById" },
  { method: "GET", path: "/collection/{id}/icons", operationId: "getCollectionIconsById" },
  { method: "GET", path: "/collection/{slug}", operationId: "getCollectionBySlug" },
  { method: "GET", path: "/collection/{slug}/icons", operationId: "getCollectionIconsBySlug" },
  { method: "GET", path: "/collections", operationId: "getAllCollections" },
  { method: "GET", path: "/icon/{id}", operationId: "getIconById" },
  { method: "GET", path: "/icon/{term}", operationId: "getIconByTerm" },
  { method: "GET", path: "/icons/recent_uploads", operationId: "getRecentIcons" },
  { method: "GET", path: "/icons/{term}", operationId: "getIconsByTerm" },
  { method: "GET", path: "/oauth/usage", operationId: "getApiQuotaStatus" },
  { method: "GET", path: "/user/{user_id}/collections", operationId: "getUserCollections" },
  { method: "GET", path: "/user/{user_id}/collections/{slug}", operationId: "getUserCollection" },
  { method: "GET", path: "/user/{username}/uploads", operationId: "getUserUploadsWithUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Pagination parameters shared by the list endpoints. */
export interface PageParams {
  /** Maximum number of results. */
  limit?: number;
  /** Number of results to displace or skip over. */
  offset?: number;
  /** Number of results of `limit` length to displace or skip over. */
  page?: number;
}

/** Parameters of `GET /icons/{term}`. */
export interface IconSearchParams extends PageParams {
  /** Restrict results to public domain icons (`1` enables the filter). */
  limitToPublicDomain?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://api.thenounproject.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Encode one path segment, rejecting traversal and header-injection payloads. */
function seg(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.includes("..") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(raw);
}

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

function parseBody(text: string, ok: boolean): Json | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function compact(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function pageQuery(params: PageParams): Record<string, QueryValue> {
  return compact({ limit: params.limit, offset: params.offset, page: params.page });
}

/**
 * Typed client for The Noun Project API.
 *
 * @example
 * const client = new OrchidClient();
 * const icons = await client.getIconsByTerm("cat", { limit: 5 });
 */
export class OrchidClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    return url;
  }

  /** `GET /collection/{id}` — a single collection by numeric id. */
  getCollectionById(id: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/collection/${seg(id)}`, {}, options);
  }

  /** `GET /collection/{id}/icons` — icons belonging to a collection id. */
  getCollectionIconsById(
    id: number,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("GET", `/collection/${seg(id)}/icons`, pageQuery(params), options);
  }

  /** `GET /collection/{slug}` — a single collection by slug. */
  getCollectionBySlug(slug: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/collection/${seg(slug)}`, {}, options);
  }

  /** `GET /collection/{slug}/icons` — icons belonging to a collection slug. */
  getCollectionIconsBySlug(
    slug: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("GET", `/collection/${seg(slug)}/icons`, pageQuery(params), options);
  }

  /** `GET /collections` — every collection. */
  getAllCollections(params: PageParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/collections", pageQuery(params), options);
  }

  /** `GET /icon/{id}` — a single icon by numeric id. */
  getIconById(id: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/icon/${seg(id)}`, {}, options);
  }

  /** `GET /icon/{term}` — a single icon by term. */
  getIconByTerm(term: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/icon/${seg(term)}`, {}, options);
  }

  /** `GET /icons/recent_uploads` — most recently uploaded icons. */
  getRecentIcons(params: PageParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/icons/recent_uploads", pageQuery(params), options);
  }

  /** `GET /icons/{term}` — icons matching a term. */
  getIconsByTerm(
    term: string,
    params: IconSearchParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request(
      "GET",
      `/icons/${seg(term)}`,
      compact({ ...pageQuery(params), limit_to_public_domain: params.limitToPublicDomain }),
      options
    );
  }

  /** `GET /oauth/usage` — current OAuth usage and limits. */
  getApiQuotaStatus(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/oauth/usage", {}, options);
  }

  /** `GET /user/{user_id}/collections` — collections owned by a user id. */
  getUserCollections(userId: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/user/${seg(userId)}/collections`, {}, options);
  }

  /** `GET /user/{user_id}/collections/{slug}` — one collection of a user. */
  getUserCollection(userId: number, slug: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/user/${seg(userId)}/collections/${seg(slug)}`, {}, options);
  }

  /** `GET /user/{username}/uploads` — uploads of a user by username. */
  getUserUploadsWithUser(
    username: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request("GET", `/user/${seg(username)}/uploads`, pageQuery(params), options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Json> {
    const url = this.buildUrl(path, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed ?? null;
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
