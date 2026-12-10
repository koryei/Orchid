/**
 * Zero-dependency TypeScript SDK for the Google Notebooks API (v2).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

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

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link NotebooksClient}. */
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

/** Query parameters accepted by the paged list operations. */
export interface ListQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  orderBy?: string;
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

const DEFAULT_BASE_URL = "https://notebooks.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const SEGMENT = /^[A-Za-z0-9._~!$&'()*+,;=:@-]+$/;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate and encode a path parameter that may be a slash-separated resource
 * name (`projects/p/locations/l/instances/i`). Traversal segments are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CRLF.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === ".." || !SEGMENT.test(segment)) {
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

function queryRecord(query: object | undefined): Record<string, QueryValue> {
  const record: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      record[key] = value;
    }
  }
  return record;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v2/{name}", operationId: "notebooks.projects.locations.operations.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "notebooks.projects.locations.operations.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "notebooks.projects.locations.instances.patch" },
  { method: "POST", path: "/v2/{name}:cancel", operationId: "notebooks.projects.locations.operations.cancel" },
  { method: "GET", path: "/v2/{name}/instances:getConfig", operationId: "notebooks.projects.locations.instances.getConfig" },
  { method: "GET", path: "/v2/{name}/locations", operationId: "notebooks.projects.locations.list" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "notebooks.projects.locations.operations.list" },
  { method: "POST", path: "/v2/{name}:diagnose", operationId: "notebooks.projects.locations.instances.diagnose" },
  { method: "POST", path: "/v2/{name}:reportInfoSystem", operationId: "notebooks.projects.locations.instances.reportInfoSystem" },
  { method: "POST", path: "/v2/{name}:reset", operationId: "notebooks.projects.locations.instances.reset" },
  { method: "POST", path: "/v2/{name}:rollback", operationId: "notebooks.projects.locations.instances.rollback" },
  { method: "POST", path: "/v2/{name}:start", operationId: "notebooks.projects.locations.instances.start" },
  { method: "POST", path: "/v2/{name}:stop", operationId: "notebooks.projects.locations.instances.stop" },
  { method: "POST", path: "/v2/{name}:upgrade", operationId: "notebooks.projects.locations.instances.upgrade" },
  { method: "POST", path: "/v2/{name}:upgradeSystem", operationId: "notebooks.projects.locations.instances.upgradeSystem" },
  { method: "GET", path: "/v2/{notebookInstance}:checkUpgradability", operationId: "notebooks.projects.locations.instances.checkUpgradability" },
  { method: "POST", path: "/v2/{notebookInstance}:resizeDisk", operationId: "notebooks.projects.locations.instances.resizeDisk" },
  { method: "GET", path: "/v2/{parent}/instances", operationId: "notebooks.projects.locations.instances.list" },
  { method: "POST", path: "/v2/{parent}/instances", operationId: "notebooks.projects.locations.instances.create" },
  { method: "GET", path: "/v2/{resource}:getIamPolicy", operationId: "notebooks.projects.locations.instances.getIamPolicy" },
  { method: "POST", path: "/v2/{resource}:setIamPolicy", operationId: "notebooks.projects.locations.instances.setIamPolicy" },
  { method: "POST", path: "/v2/{resource}:testIamPermissions", operationId: "notebooks.projects.locations.instances.testIamPermissions" },
];

/**
 * Typed client for the Notebooks API.
 *
 * @example
 * const client = new NotebooksClient({ accessToken });
 * const instance = await client.getInstance("projects/demo/locations/us-central1/instances/a");
 */
export class NotebooksClient {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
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

  /** `GET /v2/{name}` (`notebooks.projects.locations.operations.get`). */
  getOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{name}", { name }, options);
  }

  /** `DELETE /v2/{name}` (`notebooks.projects.locations.operations.delete`). */
  deleteOperation(
    name: string,
    params: { requestId?: string; signal?: AbortSignal } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v2/{name}", { name }, {
      query: queryRecord({ requestId: params.requestId }),
      signal: params.signal,
    });
  }

  /** `PATCH /v2/{name}` (`notebooks.projects.locations.instances.patch`). */
  patchInstance(
    name: string,
    params: { requestId?: string; updateMask?: string; body?: unknown; signal?: AbortSignal } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v2/{name}", { name }, {
      query: queryRecord({ requestId: params.requestId, updateMask: params.updateMask }),
      body: params.body,
      signal: params.signal,
    });
  }

  /** `POST /v2/{name}:cancel` (`notebooks.projects.locations.operations.cancel`). */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:cancel", { name }, options);
  }

  /** `GET /v2/{name}/instances:getConfig` (`notebooks.projects.locations.instances.getConfig`). */
  getInstanceConfig(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{name}/instances:getConfig", { name }, options);
  }

  /** `GET /v2/{name}/locations` (`notebooks.projects.locations.list`). */
  listLocations(name: string, params: ListQuery & { signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{name}/locations", { name }, {
      query: queryRecord(params),
      signal: params.signal,
    });
  }

  /** `GET /v2/{name}/operations` (`notebooks.projects.locations.operations.list`). */
  listOperations(name: string, params: ListQuery & { signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{name}/operations", { name }, {
      query: queryRecord(params),
      signal: params.signal,
    });
  }

  /** `POST /v2/{name}:diagnose` (`notebooks.projects.locations.instances.diagnose`). */
  diagnoseInstance(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:diagnose", { name }, options);
  }

  /** `POST /v2/{name}:reportInfoSystem` (`notebooks.projects.locations.instances.reportInfoSystem`). */
  reportInstanceInfoSystem(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:reportInfoSystem", { name }, options);
  }

  /** `POST /v2/{name}:reset` (`notebooks.projects.locations.instances.reset`). */
  resetInstance(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:reset", { name }, options);
  }

  /** `POST /v2/{name}:rollback` (`notebooks.projects.locations.instances.rollback`). */
  rollbackInstance(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:rollback", { name }, options);
  }

  /** `POST /v2/{name}:start` (`notebooks.projects.locations.instances.start`). */
  startInstance(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:start", { name }, options);
  }

  /** `POST /v2/{name}:stop` (`notebooks.projects.locations.instances.stop`). */
  stopInstance(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:stop", { name }, options);
  }

  /** `POST /v2/{name}:upgrade` (`notebooks.projects.locations.instances.upgrade`). */
  upgradeInstance(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:upgrade", { name }, options);
  }

  /** `POST /v2/{name}:upgradeSystem` (`notebooks.projects.locations.instances.upgradeSystem`). */
  upgradeInstanceSystem(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{name}:upgradeSystem", { name }, options);
  }

  /** `GET /v2/{notebookInstance}:checkUpgradability` (`notebooks.projects.locations.instances.checkUpgradability`). */
  checkUpgradability(notebookInstance: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{notebookInstance}:checkUpgradability", { notebookInstance }, options);
  }

  /** `POST /v2/{notebookInstance}:resizeDisk` (`notebooks.projects.locations.instances.resizeDisk`). */
  resizeDisk(notebookInstance: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{notebookInstance}:resizeDisk", { notebookInstance }, options);
  }

  /** `GET /v2/{parent}/instances` (`notebooks.projects.locations.instances.list`). */
  listInstances(parent: string, params: ListQuery & { signal?: AbortSignal } = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{parent}/instances", { parent }, {
      query: queryRecord(params),
      signal: params.signal,
    });
  }

  /** `POST /v2/{parent}/instances` (`notebooks.projects.locations.instances.create`). */
  createInstance(
    parent: string,
    params: { instanceId?: string; requestId?: string; body?: unknown; signal?: AbortSignal } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{parent}/instances", { parent }, {
      query: queryRecord({ instanceId: params.instanceId, requestId: params.requestId }),
      body: params.body,
      signal: params.signal,
    });
  }

  /** `GET /v2/{resource}:getIamPolicy` (`notebooks.projects.locations.instances.getIamPolicy`). */
  getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number; signal?: AbortSignal } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2/{resource}:getIamPolicy", { resource }, {
      query: queryRecord({ "options.requestedPolicyVersion": params.requestedPolicyVersion }),
      signal: params.signal,
    });
  }

  /** `POST /v2/{resource}:setIamPolicy` (`notebooks.projects.locations.instances.setIamPolicy`). */
  setIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{resource}:setIamPolicy", { resource }, options);
  }

  /** `POST /v2/{resource}:testIamPermissions` (`notebooks.projects.locations.instances.testIamPermissions`). */
  testIamPermissions(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{resource}:testIamPermissions", { resource }, options);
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

/** Convenience factory mirroring `new NotebooksClient(options)`. */
export function createClient(options: ClientOptions = {}): NotebooksClient {
  return new NotebooksClient(options);
}
