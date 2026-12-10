/**
 * Zero-dependency TypeScript SDK for the CyCAT public API
 * (`apisguru-apis-cycat.org-0.9-swagger`).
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
  { method: "GET", path: "/child/{uuid}", operationId: "get_child" },
  { method: "GET", path: "/generate/uuid", operationId: "get_generate_uuid" },
  { method: "GET", path: "/info", operationId: "get_info" },
  { method: "GET", path: "/list/project/{start}/{end}", operationId: "get_list_project" },
  { method: "GET", path: "/list/publisher/{start}/{end}", operationId: "get_list_publisher" },
  { method: "GET", path: "/lookup/{uuid}", operationId: "get_lookup" },
  {
    method: "GET",
    path: "/namespace/finduuid/{namespace}/{namespaceid}",
    operationId: "get_namespacefinduuid",
  },
  { method: "GET", path: "/namespace/getall", operationId: "get_namespacegetall" },
  { method: "GET", path: "/namespace/getid/{namespace}", operationId: "get_namespacegetid" },
  { method: "GET", path: "/parent/{uuid}", operationId: "get_parent" },
  { method: "POST", path: "/propose", operationId: "post_propose" },
  {
    method: "GET",
    path: "/relationships/expanded/{uuid}",
    operationId: "get_relationshipsexpanded",
  },
  { method: "GET", path: "/relationships/{uuid}", operationId: "get_relationships" },
  { method: "GET", path: "/search/{searchquery}", operationId: "get_search" },
];

/** Any JSON value returned by the CyCAT backend. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Backend status document returned by `GET /info`. */
export interface CycatInfo {
  /** Service status string, for example `OK`. */
  readonly status?: string;
  /** Backend version string. */
  readonly version?: string;
  /** Overall statistics counters for projects, publishers and items. */
  readonly statistics?: Readonly<Record<string, number>>;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link CycatClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.cycat.org`. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.cycat.org";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Decode a response body.
 *
 * JSON payloads are parsed strictly: a declared JSON content type that does not
 * parse is an error on success and a raw string on failure. Plain-text payloads
 * (such as `GET /generate/uuid`) are parsed when possible and returned verbatim
 * otherwise.
 */
function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const declaredJson = contentType.toLowerCase().includes("json");
  try {
    return JSON.parse(text);
  } catch {
    if (ok && declaredJson) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the CyCAT public API.
 *
 * @example
 * const client = new CycatClient();
 * const namespaces = await client.namespaceGetAll();
 */
export class CycatClient {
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
      return encodePathSegment(value);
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

  /** `GET /child/{uuid}` - child UUID(s) of a project or publisher UUID. */
  async getChild(uuid: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/child/{uuid}", { uuid }, undefined, undefined, options);
  }

  /** `GET /generate/uuid` - generate an RFC4122 version 4 UUID. */
  async generateUuid(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/generate/uuid", {}, undefined, undefined, options);
  }

  /** `GET /info` - backend status, statistics and version. */
  async getInfo(options: RequestOptions = {}): Promise<CycatInfo> {
    return this.request<CycatInfo>("GET", "/info", {}, undefined, undefined, options);
  }

  /** `GET /list/project/{start}/{end}` - list projects by pagination window. */
  async listProjects(start: number, end: number, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/list/project/{start}/{end}",
      { start, end },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /list/publisher/{start}/{end}` - list publishers by pagination window. */
  async listPublishers(start: number, end: number, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/list/publisher/{start}/{end}",
      { start, end },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /lookup/{uuid}` - lookup a UUID registered in CyCAT. */
  async lookup(uuid: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/lookup/{uuid}", { uuid }, undefined, undefined, options);
  }

  /** `GET /namespace/finduuid/{namespace}/{namespaceid}` - UUIDs for a namespace id. */
  async namespaceFindUuid(
    namespace: string,
    namespaceId: string,
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/namespace/finduuid/{namespace}/{namespaceid}",
      { namespace, namespaceid: namespaceId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /namespace/getall` - list every known namespace. */
  async namespaceGetAll(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      "/namespace/getall",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET /namespace/getid/{namespace}` - every id of one namespace. */
  async namespaceGetId(namespace: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/namespace/getid/{namespace}",
      { namespace },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /parent/{uuid}` - parent UUID(s) of a project or item UUID. */
  async getParent(uuid: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/parent/{uuid}", { uuid }, undefined, undefined, options);
  }

  /** `POST /propose` - propose a new resource to CyCAT. */
  async propose(body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("POST", "/propose", {}, undefined, body, options);
  }

  /** `GET /relationships/expanded/{uuid}` - relationships with their meta information. */
  async relationshipsExpanded(uuid: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/relationships/expanded/{uuid}",
      { uuid },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /relationships/{uuid}` - relationship UUID(s) of a UUID. */
  async relationships(uuid: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/relationships/{uuid}",
      { uuid },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /search/{searchquery}` - full-text search returning matching UUIDs. */
  async search(searchQuery: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>(
      "GET",
      "/search/{searchquery}",
      { searchquery: searchQuery },
      undefined,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: Json | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type") ?? "");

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

/** Convenience factory mirroring `new CycatClient(options)`. */
export function createClient(options: ClientOptions = {}): CycatClient {
  return new CycatClient(options);
}
