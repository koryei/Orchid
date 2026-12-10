/**
 * Zero-dependency TypeScript SDK for the Cloud TPU API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * `SDK_ENDPOINTS` is the 100% manifest of the operations declared in the
 * OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the `(METHOD, path)` pairs defined by the Cloud TPU v1 document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "tpu.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "tpu.projects.locations.tensorflowVersions.get" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "tpu.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "tpu.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "tpu.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:reimage", operationId: "tpu.projects.locations.nodes.reimage" },
  { method: "POST", path: "/v1/{name}:start", operationId: "tpu.projects.locations.nodes.start" },
  { method: "POST", path: "/v1/{name}:stop", operationId: "tpu.projects.locations.nodes.stop" },
  { method: "GET", path: "/v1/{parent}/acceleratorTypes", operationId: "tpu.projects.locations.acceleratorTypes.list" },
  { method: "GET", path: "/v1/{parent}/nodes", operationId: "tpu.projects.locations.nodes.list" },
  { method: "POST", path: "/v1/{parent}/nodes", operationId: "tpu.projects.locations.nodes.create" },
  { method: "GET", path: "/v1/{parent}/tensorflowVersions", operationId: "tpu.projects.locations.tensorflowVersions.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  done?: boolean;
  error?: { code?: number; message?: string; details?: readonly JsonObject[] };
  metadata?: JsonObject;
  response?: JsonObject;
}

/** A Cloud TPU node. */
export interface Node {
  name?: string;
  acceleratorType?: string;
  tensorflowVersion?: string;
  description?: string;
  state?: string;
  health?: string;
  network?: string;
  cidrBlock?: string;
  networkEndpoints?: readonly { ipAddress?: string; port?: number }[];
}

/** A TensorFlow version available to nodes. */
export interface TensorFlowVersion {
  name?: string;
  version?: string;
}

/** An accelerator type available to nodes. */
export interface AcceleratorType {
  name?: string;
  type?: string;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Constructor options for {@link TpuClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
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
const UNSAFE_SEGMENT = /[\u0000-\u001f\u007f\\]|%2e|%2f|%5c/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter segment by segment so Google resource names such as
 * `projects/p/locations/l` stay usable while traversal sequences, backslashes
 * and control characters are rejected.
 */
export function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === ".." || UNSAFE_SEGMENT.test(segment)) {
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
 * Typed client for the Cloud TPU API (v1).
 *
 * @example
 * const client = new TpuClient({ accessToken });
 * const nodes = await client.call("tpu.projects.locations.nodes.list", {
 *   path: { parent: "projects/demo/locations/us-central1-a" },
 * });
 */
export class TpuClient {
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

  /** `DELETE /v1/{name}` deletes a long-running operation. */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, options);
  }

  /** `GET /v1/{name}` gets a TensorFlow version. */
  getTensorFlowVersion(name: string, options: RequestOptions = {}): Promise<TensorFlowVersion> {
    return this.request<TensorFlowVersion>("GET", "/v1/{name}", { name }, options);
  }

  /** `GET /v1/{name}/locations` lists supported locations. */
  listLocations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/locations", { name }, options);
  }

  /** `GET /v1/{name}/operations` lists long-running operations. */
  listOperations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/operations", { name }, options);
  }

  /** `POST /v1/{name}:cancel` starts asynchronous operation cancellation. */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, options);
  }

  /** `POST /v1/{name}:reimage` reimages a node's OS. */
  reimageNode(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:reimage", { name }, options);
  }

  /** `POST /v1/{name}:start` starts a node. */
  startNode(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:start", { name }, options);
  }

  /** `POST /v1/{name}:stop` stops a single-node TPU. */
  stopNode(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:stop", { name }, options);
  }

  /** `GET /v1/{parent}/acceleratorTypes` lists accelerator types. */
  listAcceleratorTypes(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/acceleratorTypes", { parent }, options);
  }

  /** `GET /v1/{parent}/nodes` lists nodes. */
  listNodes(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/nodes", { parent }, options);
  }

  /** `POST /v1/{parent}/nodes` creates a node. */
  createNode(parent: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/nodes", { parent }, options);
  }

  /** `GET /v1/{parent}/tensorflowVersions` lists TensorFlow versions. */
  listTensorFlowVersions(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/tensorflowVersions", { parent }, options);
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);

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

/** Convenience factory mirroring `new TpuClient(options)`. */
export function createClient(options: ClientOptions = {}): TpuClient {
  return new TpuClient(options);
}
