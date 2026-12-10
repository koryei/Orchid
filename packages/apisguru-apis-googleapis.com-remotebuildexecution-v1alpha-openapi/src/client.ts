/**
 * Zero-dependency TypeScript SDK for the Remote Build Execution API v1alpha
 * (`apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi`).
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
  { method: "DELETE", path: "/v1alpha/{name}", operationId: "remotebuildexecution.projects.instances.workerpools.delete" },
  { method: "GET", path: "/v1alpha/{name}", operationId: "remotebuildexecution.projects.operations.get" },
  { method: "PATCH", path: "/v1alpha/{name}", operationId: "remotebuildexecution.projects.instances.workerpools.patch" },
  { method: "POST", path: "/v1alpha/{name}:testNotify", operationId: "remotebuildexecution.projects.instances.testNotify" },
  { method: "GET", path: "/v1alpha/{parent}/instances", operationId: "remotebuildexecution.projects.instances.list" },
  { method: "POST", path: "/v1alpha/{parent}/instances", operationId: "remotebuildexecution.projects.instances.create" },
  { method: "GET", path: "/v1alpha/{parent}/workerpools", operationId: "remotebuildexecution.projects.instances.workerpools.list" },
  { method: "POST", path: "/v1alpha/{parent}/workerpools", operationId: "remotebuildexecution.projects.instances.workerpools.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Standard Google API system query parameters. */
export interface SystemParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link RemoteBuildExecutionClient}. */
export interface ClientOptions {
  /** API root; defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://admin-remotebuildexecution.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CRLF = /[\r\n\u0000]/;
const SAFE_SEGMENT = /^[A-Za-z0-9._~:@!$&'()*+,;=%=-]+$/;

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
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "" && segments.length > 1) {
      throw new Error(`Malformed path parameter: ${raw}`);
    }
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (segment.length > 0 && !SAFE_SEGMENT.test(segment)) {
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

function systemQuery(params: SystemParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
}

/** Options for `workerpools.patch`. */
export interface PatchWorkerPoolOptions extends RequestOptions, SystemParams {
  /** Deprecated: whether to enable Stackdriver logging for this instance. */
  loggingEnabled?: boolean;
  /** Deprecated: name of the instance to update. */
  name1?: string;
  /** Field mask selecting the worker pool fields to update. */
  updateMask?: string;
}

/** Options for `workerpools.list`. */
export interface ListWorkerPoolsOptions extends RequestOptions, SystemParams {
  /** Optional filter expression applied to the listed worker pools. */
  filter?: string;
}

/**
 * Typed client for the Remote Build Execution API v1alpha.
 *
 * @example
 * const client = new RemoteBuildExecutionClient({ accessToken });
 * const instances = await client.listInstances("projects/demo");
 */
export class RemoteBuildExecutionClient {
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
    const merged: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && merged["key"] === undefined) {
      merged["key"] = this.apiKey;
    }
    for (const [key, value] of Object.entries(merged)) {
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

  /** `DELETE /v1alpha/{name}` (`workerpools.delete`) — deletes a worker pool. */
  deleteWorkerPool(name: string, options: RequestOptions & SystemParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1alpha/{name}", { name }, {
      ...options,
      query: { ...systemQuery(options), ...options.query },
    });
  }

  /** `GET /v1alpha/{name}` (`operations.get`) — gets a long-running operation. */
  getOperation(name: string, options: RequestOptions & SystemParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{name}", { name }, {
      ...options,
      query: { ...systemQuery(options), ...options.query },
    });
  }

  /** `PATCH /v1alpha/{name}` (`workerpools.patch`) — updates a worker pool. */
  patchWorkerPool(
    name: string,
    body?: unknown,
    options: PatchWorkerPoolOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1alpha/{name}", { name }, {
      signal: options.signal,
      body,
      query: {
        ...systemQuery(options),
        loggingEnabled: options.loggingEnabled,
        name1: options.name1,
        updateMask: options.updateMask,
        ...options.query,
      },
    });
  }

  /** `POST /v1alpha/{name}:testNotify` (`instances.testNotify`) — sends a test notification. */
  testNotifyInstance(
    name: string,
    body?: unknown,
    options: RequestOptions & SystemParams = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:testNotify", { name }, {
      ...options,
      body,
      query: { ...systemQuery(options), ...options.query },
    });
  }

  /** `GET /v1alpha/{parent}/instances` (`instances.list`) — lists instances in a project. */
  listInstances(parent: string, options: RequestOptions & SystemParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{parent}/instances", { parent }, {
      ...options,
      query: { ...systemQuery(options), ...options.query },
    });
  }

  /** `POST /v1alpha/{parent}/instances` (`instances.create`) — creates an instance. */
  createInstance(
    parent: string,
    body?: unknown,
    options: RequestOptions & SystemParams = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{parent}/instances", { parent }, {
      ...options,
      body,
      query: { ...systemQuery(options), ...options.query },
    });
  }

  /** `GET /v1alpha/{parent}/workerpools` (`workerpools.list`) — lists worker pools in an instance. */
  listWorkerPools(parent: string, options: ListWorkerPoolsOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{parent}/workerpools", { parent }, {
      signal: options.signal,
      query: {
        ...systemQuery(options),
        filter: options.filter,
        ...options.query,
      },
    });
  }

  /** `POST /v1alpha/{parent}/workerpools` (`workerpools.create`) — creates a worker pool. */
  createWorkerPool(
    parent: string,
    body?: unknown,
    options: RequestOptions & SystemParams = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{parent}/workerpools", { parent }, {
      ...options,
      body,
      query: { ...systemQuery(options), ...options.query },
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

/** Convenience factory mirroring `new RemoteBuildExecutionClient(options)`. */
export function createClient(options: ClientOptions = {}): RemoteBuildExecutionClient {
  return new RemoteBuildExecutionClient(options);
}
