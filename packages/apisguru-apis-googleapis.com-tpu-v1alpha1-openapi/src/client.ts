/**
 * Zero-dependency TypeScript SDK for the Cloud TPU API (v1alpha1), generated
 * from `specs/valid/apisguru-apis-googleapis.com-tpu-v1alpha1-openapi.json`.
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
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "tpu.projects.locations.operations.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "tpu.projects.locations.tensorflowVersions.get" },
  { method: "GET", path: "/v1alpha1/{name}/locations", operationId: "tpu.projects.locations.list" },
  { method: "GET", path: "/v1alpha1/{name}/operations", operationId: "tpu.projects.locations.operations.list" },
  { method: "POST", path: "/v1alpha1/{name}:cancel", operationId: "tpu.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1alpha1/{name}:reimage", operationId: "tpu.projects.locations.nodes.reimage" },
  { method: "POST", path: "/v1alpha1/{name}:start", operationId: "tpu.projects.locations.nodes.start" },
  { method: "POST", path: "/v1alpha1/{name}:stop", operationId: "tpu.projects.locations.nodes.stop" },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/acceleratorTypes",
    operationId: "tpu.projects.locations.acceleratorTypes.list",
  },
  { method: "GET", path: "/v1alpha1/{parent}/nodes", operationId: "tpu.projects.locations.nodes.list" },
  { method: "POST", path: "/v1alpha1/{parent}/nodes", operationId: "tpu.projects.locations.nodes.create" },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/tensorflowVersions",
    operationId: "tpu.projects.locations.tensorflowVersions.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A tensorflow version that a Node can be configured with. */
export interface TensorFlowVersion extends JsonObject {
  readonly name?: string;
  readonly version?: string;
}

/** An accelerator type that a Node can be configured with. */
export interface AcceleratorType extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location extends JsonObject {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
}

/** A long-running operation returned by mutating TPU calls. */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly done?: boolean;
}

/** A TPU instance. */
export interface Node extends JsonObject {
  readonly name?: string;
  readonly acceleratorType?: string;
  readonly tensorflowVersion?: string;
  readonly state?: string;
  readonly health?: string;
}

/** Request body for `ReimageNode`. */
export interface ReimageNodeRequest extends JsonObject {
  readonly tensorflowVersion?: string;
}

/** Request body for `StartNode`. */
export interface StartNodeRequest extends JsonObject {}

/** Request body for `StopNode`. */
export interface StopNodeRequest extends JsonObject {}

/** The query parameters shared by every operation of the API. */
export interface CommonQuery {
  [key: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Query parameters accepted by list operations. */
export interface ListQuery extends CommonQuery {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `operations.delete`. */
export interface DeleteOperationQuery extends CommonQuery {
  requestId?: string;
}

/** Query parameters accepted by `nodes.create`. */
export interface CreateNodeQuery extends CommonQuery {
  nodeId?: string;
  requestId?: string;
}

/** Constructor options for {@link TpuClient}. */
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
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENT = /^\.\.?$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter. Google resource names legitimately contain `/`
 * (`projects/p/locations/l/nodes/n`), so each segment is validated and encoded
 * separately while `.`/`..`, empty segments and control characters are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || DOT_SEGMENT.test(segment) || segment.includes("%")) {
      throw new Error(`Unsafe path parameter: ${name}`);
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

/**
 * Typed client for the Cloud TPU API.
 *
 * @example
 * const client = new TpuClient({ accessToken });
 * const locations = await client.listLocations("projects/demo");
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

  /** `DELETE /v1alpha1/{name}` (`tpu.projects.locations.operations.delete`). */
  deleteOperation(
    name: string,
    query: DeleteOperationQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1alpha1/{name}", { name }, { query, ...options });
  }

  /** `GET /v1alpha1/{name}` (`tpu.projects.locations.tensorflowVersions.get`). */
  getTensorFlowVersion(name: string, options: RequestOptions = {}): Promise<TensorFlowVersion> {
    return this.request<TensorFlowVersion>("GET", "/v1alpha1/{name}", { name }, options);
  }

  /** `GET /v1alpha1/{name}/locations` (`tpu.projects.locations.list`). */
  listLocations(name: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{name}/locations", { name }, { query, ...options });
  }

  /** `GET /v1alpha1/{name}/operations` (`tpu.projects.locations.operations.list`). */
  listOperations(name: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{name}/operations", { name }, { query, ...options });
  }

  /** `POST /v1alpha1/{name}:cancel` (`tpu.projects.locations.operations.cancel`). */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{name}:cancel", { name }, options);
  }

  /** `POST /v1alpha1/{name}:reimage` (`tpu.projects.locations.nodes.reimage`). */
  reimageNode(
    name: string,
    body: ReimageNodeRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha1/{name}:reimage", { name }, { body, ...options });
  }

  /** `POST /v1alpha1/{name}:start` (`tpu.projects.locations.nodes.start`). */
  startNode(name: string, body: StartNodeRequest = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha1/{name}:start", { name }, { body, ...options });
  }

  /** `POST /v1alpha1/{name}:stop` (`tpu.projects.locations.nodes.stop`). */
  stopNode(name: string, body: StopNodeRequest = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha1/{name}:stop", { name }, { body, ...options });
  }

  /** `GET /v1alpha1/{parent}/acceleratorTypes` (`tpu.projects.locations.acceleratorTypes.list`). */
  listAcceleratorTypes(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha1/{parent}/acceleratorTypes",
      { parent },
      { query, ...options }
    );
  }

  /** `GET /v1alpha1/{parent}/nodes` (`tpu.projects.locations.nodes.list`). */
  listNodes(parent: string, query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{parent}/nodes", { parent }, { query, ...options });
  }

  /** `POST /v1alpha1/{parent}/nodes` (`tpu.projects.locations.nodes.create`). */
  createNode(
    parent: string,
    body: Node = {},
    query: CreateNodeQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha1/{parent}/nodes", { parent }, { query, body, ...options });
  }

  /** `GET /v1alpha1/{parent}/tensorflowVersions` (`tpu.projects.locations.tensorflowVersions.list`). */
  listTensorFlowVersions(
    parent: string,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha1/{parent}/tensorflowVersions",
      { parent },
      { query, ...options }
    );
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions & { query?: Record<string, QueryValue>; body?: unknown } = {}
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

/** Convenience factory mirroring `new TpuClient(options)`. */
export function createClient(options: ClientOptions = {}): TpuClient {
  return new TpuClient(options);
}
