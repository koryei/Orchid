/**
 * Zero-dependency TypeScript SDK for the GKE Hub API (v1alpha2).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Generated from `specs/valid/apisguru-apis-googleapis.com-gkehub-v1alpha2-openapi.json`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1alpha2/{name}",
    operationId: "gkehub.projects.locations.operations.delete",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}",
    operationId: "gkehub.projects.locations.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha2/{name}",
    operationId: "gkehub.projects.locations.memberships.patch",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}/locations",
    operationId: "gkehub.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}/operations",
    operationId: "gkehub.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1alpha2/{name}:cancel",
    operationId: "gkehub.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}:generateConnectManifest",
    operationId: "gkehub.projects.locations.memberships.generateConnectManifest",
  },
  {
    method: "GET",
    path: "/v1alpha2/{parent}/memberships",
    operationId: "gkehub.projects.locations.memberships.list",
  },
  {
    method: "POST",
    path: "/v1alpha2/{parent}/memberships",
    operationId: "gkehub.projects.locations.memberships.create",
  },
  {
    method: "POST",
    path: "/v1alpha2/{project}:initializeHub",
    operationId: "gkehub.projects.locations.global.memberships.initializeHub",
  },
  {
    method: "GET",
    path: "/v1alpha2/{resource}:getIamPolicy",
    operationId: "gkehub.projects.locations.memberships.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha2/{resource}:setIamPolicy",
    operationId: "gkehub.projects.locations.memberships.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha2/{resource}:testIamPermissions",
    operationId: "gkehub.projects.locations.memberships.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link GkeHubClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key appended as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://gkehub.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|\\|[\u0000-\u001f\u007f])/;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.startsWith("/") || raw.startsWith("//") || UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

/**
 * Typed client for the GKE Hub API (v1alpha2).
 *
 * @example
 * const client = new GkeHubClient({ accessToken });
 * const locations = await client.call("gkehub.projects.locations.list", {
 *   path: { name: "projects/demo" },
 * });
 */
export class GkeHubClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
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

  /** `GET /v1alpha2/{name}/locations` (`gkehub.projects.locations.list`). */
  listLocations(
    name: string,
    options: RequestOptions & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    const { filter, pageSize, pageToken, ...rest } = options;
    return this.request<JsonObject>("GET", "/v1alpha2/{name}/locations", { name }, {
      ...rest,
      query: { filter, pageSize, pageToken, ...rest.query },
    });
  }

  /** `GET /v1alpha2/{name}/operations` (`gkehub.projects.locations.operations.list`). */
  listOperations(
    name: string,
    options: RequestOptions & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    const { filter, pageSize, pageToken, ...rest } = options;
    return this.request<JsonObject>("GET", "/v1alpha2/{name}/operations", { name }, {
      ...rest,
      query: { filter, pageSize, pageToken, ...rest.query },
    });
  }

  /** `GET /v1alpha2/{name}` (`gkehub.projects.locations.operations.get`). */
  getOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha2/{name}", { name }, options);
  }

  /** `DELETE /v1alpha2/{name}` (`gkehub.projects.locations.operations.delete`). */
  deleteOperation(name: string, options: RequestOptions & { force?: boolean } = {}): Promise<JsonObject> {
    const { force, ...rest } = options;
    return this.request<JsonObject>("DELETE", "/v1alpha2/{name}", { name }, {
      ...rest,
      query: { force, ...rest.query },
    });
  }

  /** `GET /v1alpha2/{parent}/memberships` (`gkehub.projects.locations.memberships.list`). */
  listMemberships(
    parent: string,
    options: RequestOptions & {
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<JsonObject> {
    const { filter, orderBy, pageSize, pageToken, ...rest } = options;
    return this.request<JsonObject>("GET", "/v1alpha2/{parent}/memberships", { parent }, {
      ...rest,
      query: { filter, orderBy, pageSize, pageToken, ...rest.query },
    });
  }

  /** `POST /v1alpha2/{parent}/memberships` (`gkehub.projects.locations.memberships.create`). */
  createMembership(
    parent: string,
    body: unknown,
    options: RequestOptions & { membershipId?: string } = {}
  ): Promise<JsonObject> {
    const { membershipId, ...rest } = options;
    return this.request<JsonObject>("POST", "/v1alpha2/{parent}/memberships", { parent }, {
      ...rest,
      body,
      query: { membershipId, ...rest.query },
    });
  }

  /** Low-level request helper used by {@link call} and typed methods. */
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
}

/** Convenience factory mirroring `new GkeHubClient(options)`. */
export function createClient(options: ClientOptions = {}): GkeHubClient {
  return new GkeHubClient(options);
}
