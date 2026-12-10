/**
 * Zero-dependency TypeScript SDK for the Cloud TPU API (v2alpha1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec, type QueryParamType } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec, type QueryParamType };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link TpuClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server `https://tpu.googleapis.com/`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://tpu.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const SAFE_SEGMENT = /^[A-Za-z0-9._~:+-]+$/;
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
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment === "" || segment === "." || segment === ".." || !SAFE_SEGMENT.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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

function coerceQuery(type: QueryParamType, value: QueryValue): string {
  if (type === "boolean" && typeof value === "boolean") {
    return value ? "true" : "false";
  }
  return String(value);
}

/**
 * Typed client for the Cloud TPU API.
 *
 * @example
 * const client = new TpuClient({ accessToken });
 * const node = await client.call("tpu.projects.locations.nodes.list", {
 *   path: { parent: "projects/demo/locations/us-central1-a" },
 * });
 */
export class TpuClient {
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
    const query: Record<string, QueryValue> = { ...(params.query ?? {}) };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    for (const param of endpoint.queryParams) {
      const value = query[param.name];
      if (value !== undefined && value !== null) {
        query[param.name] = coerceQuery(param.type, value);
      }
    }
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query,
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

  /** `GET /v2alpha1/{name}/locations` (`tpu.projects.locations.list`). */
  listLocations(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2alpha1/{name}/locations", { name }, options);
  }

  /** `GET /v2alpha1/{name}/operations` (`tpu.projects.locations.operations.list`). */
  listOperations(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2alpha1/{name}/operations", { name }, options);
  }

  /** `POST /v2alpha1/{name}:cancel` (`tpu.projects.locations.operations.cancel`). */
  cancelOperation(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2alpha1/{name}:cancel", { name }, options);
  }

  /** `POST /v2alpha1/{name}:getGuestAttributes` (`tpu.projects.locations.nodes.getGuestAttributes`). */
  getGuestAttributes(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2alpha1/{name}:getGuestAttributes", { name }, options);
  }

  /** `POST /v2alpha1/{name}:reset` (`tpu.projects.locations.queuedResources.reset`). */
  resetQueuedResource(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2alpha1/{name}:reset", { name }, options);
  }

  /** `POST /v2alpha1/{name}:simulateMaintenanceEvent` (`tpu.projects.locations.nodes.simulateMaintenanceEvent`). */
  simulateMaintenanceEvent(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v2alpha1/{name}:simulateMaintenanceEvent",
      { name },
      options
    );
  }

  /** `POST /v2alpha1/{name}:start` (`tpu.projects.locations.nodes.start`). */
  startNode(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2alpha1/{name}:start", { name }, options);
  }

  /** `POST /v2alpha1/{name}:stop` (`tpu.projects.locations.nodes.stop`). */
  stopNode(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2alpha1/{name}:stop", { name }, options);
  }

  /** `DELETE /v2alpha1/{name}` (`tpu.projects.locations.queuedResources.delete`). */
  deleteQueuedResource(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v2alpha1/{name}", { name }, options);
  }

  /** `GET /v2alpha1/{name}` (`tpu.projects.locations.runtimeVersions.get`). */
  getRuntimeVersion(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2alpha1/{name}", { name }, options);
  }

  /** `PATCH /v2alpha1/{name}` (`tpu.projects.locations.nodes.patch`). */
  patchNode(
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v2alpha1/{name}", { name }, options);
  }

  /** `GET /v2alpha1/{parent}/acceleratorTypes` (`tpu.projects.locations.acceleratorTypes.list`). */
  listAcceleratorTypes(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2alpha1/{parent}/acceleratorTypes",
      { parent },
      options
    );
  }

  /** `GET /v2alpha1/{parent}/nodes` (`tpu.projects.locations.nodes.list`). */
  listNodes(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2alpha1/{parent}/nodes", { parent }, options);
  }

  /** `POST /v2alpha1/{parent}/nodes` (`tpu.projects.locations.nodes.create`). */
  createNode(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2alpha1/{parent}/nodes", { parent }, options);
  }

  /** `GET /v2alpha1/{parent}/queuedResources` (`tpu.projects.locations.queuedResources.list`). */
  listQueuedResources(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2alpha1/{parent}/queuedResources",
      { parent },
      options
    );
  }

  /** `POST /v2alpha1/{parent}/queuedResources` (`tpu.projects.locations.queuedResources.create`). */
  createQueuedResource(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v2alpha1/{parent}/queuedResources",
      { parent },
      options
    );
  }

  /** `GET /v2alpha1/{parent}/reservations` (`tpu.projects.locations.reservations.list`). */
  listReservations(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2alpha1/{parent}/reservations", { parent }, options);
  }

  /** `GET /v2alpha1/{parent}/runtimeVersions` (`tpu.projects.locations.runtimeVersions.list`). */
  listRuntimeVersions(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v2alpha1/{parent}/runtimeVersions", { parent }, options);
  }

  /** `POST /v2alpha1/{parent}:generateServiceIdentity` (`tpu.projects.locations.generateServiceIdentity`). */
  generateServiceIdentity(
    parent: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v2alpha1/{parent}:generateServiceIdentity",
      { parent },
      options
    );
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TpuClient(options)`. */
export function createClient(options: ClientOptions = {}): TpuClient {
  return new TpuClient(options);
}
