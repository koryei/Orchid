/**
 * Zero-dependency TypeScript SDK for the Google Cloud Storage Transfer API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One operation of the OpenAPI document. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the (METHOD, path) pairs defined by the Storage Transfer OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/googleServiceAccounts/{projectId}", operationId: "storagetransfer.googleServiceAccounts.get" },
  { method: "GET", path: "/v1/projects/{projectId}/agentPools", operationId: "storagetransfer.projects.agentPools.list" },
  { method: "POST", path: "/v1/projects/{projectId}/agentPools", operationId: "storagetransfer.projects.agentPools.create" },
  { method: "GET", path: "/v1/transferJobs", operationId: "storagetransfer.transferJobs.list" },
  { method: "POST", path: "/v1/transferJobs", operationId: "storagetransfer.transferJobs.create" },
  { method: "DELETE", path: "/v1/{jobName}", operationId: "storagetransfer.transferJobs.delete" },
  { method: "GET", path: "/v1/{jobName}", operationId: "storagetransfer.transferJobs.get" },
  { method: "PATCH", path: "/v1/{jobName}", operationId: "storagetransfer.transferJobs.patch" },
  { method: "POST", path: "/v1/{jobName}:run", operationId: "storagetransfer.transferJobs.run" },
  { method: "DELETE", path: "/v1/{name}", operationId: "storagetransfer.projects.agentPools.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "storagetransfer.transferOperations.list" },
  { method: "PATCH", path: "/v1/{name}", operationId: "storagetransfer.projects.agentPools.patch" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "storagetransfer.transferOperations.cancel" },
  { method: "POST", path: "/v1/{name}:pause", operationId: "storagetransfer.transferOperations.pause" },
  { method: "POST", path: "/v1/{name}:resume", operationId: "storagetransfer.transferOperations.resume" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link StorageTransferClient}. */
export interface ClientOptions {
  /** API root; defaults to `https://storagetransfer.googleapis.com`. */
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

/** Paging options shared by the listing operations. */
export interface PageOptions {
  /** Maximum number of resources to return. */
  pageSize?: number;
  /** Token returned by a previous listing call. */
  pageToken?: string;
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

const DEFAULT_BASE_URL = "https://storagetransfer.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const SAFE_SEGMENT = /^[A-Za-z0-9._:~+-]+$/;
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
  if (CRLF.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (!SAFE_SEGMENT.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.join("/");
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
 * Typed client for the Storage Transfer API.
 *
 * @example
 * const client = new StorageTransferClient({ accessToken });
 * const jobs = await client.listTransferJobs("{\"projectId\":\"demo\"}");
 */
export class StorageTransferClient {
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

  /** `GET /v1/googleServiceAccounts/{projectId}`. */
  getGoogleServiceAccount(projectId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/googleServiceAccounts/{projectId}", { projectId }, options);
  }

  /** `GET /v1/projects/{projectId}/agentPools`. */
  listAgentPools(
    projectId: string,
    options: RequestOptions & PageOptions & { filter?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/projects/{projectId}/agentPools", { projectId }, {
      ...options,
      query: { filter: options.filter, pageSize: options.pageSize, pageToken: options.pageToken },
    });
  }

  /** `POST /v1/projects/{projectId}/agentPools`. */
  createAgentPool(
    projectId: string,
    body: unknown,
    options: RequestOptions & { agentPoolId?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/projects/{projectId}/agentPools", { projectId }, {
      ...options,
      query: { agentPoolId: options.agentPoolId },
      body,
    });
  }

  /** `GET /v1/transferJobs`. */
  listTransferJobs(filter: string, options: RequestOptions & PageOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/transferJobs", {}, {
      ...options,
      query: { filter, pageSize: options.pageSize, pageToken: options.pageToken },
    });
  }

  /** `POST /v1/transferJobs`. */
  createTransferJob(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/transferJobs", {}, { ...options, body });
  }

  /** `DELETE /v1/{jobName}`. */
  deleteTransferJob(jobName: string, projectId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{jobName}", { jobName }, {
      ...options,
      query: { projectId },
    });
  }

  /** `GET /v1/{jobName}`. */
  getTransferJob(jobName: string, projectId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{jobName}", { jobName }, {
      ...options,
      query: { projectId },
    });
  }

  /** `PATCH /v1/{jobName}`. */
  patchTransferJob(jobName: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/{jobName}", { jobName }, { ...options, body });
  }

  /** `POST /v1/{jobName}:run`. */
  runTransferJob(jobName: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{jobName}:run", { jobName }, { ...options, body });
  }

  /** `DELETE /v1/{name}`. */
  deleteAgentPool(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, options);
  }

  /** `GET /v1/{name}`. */
  listTransferOperations(
    name: string,
    filter: string,
    options: RequestOptions & PageOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}", { name }, {
      ...options,
      query: { filter, pageSize: options.pageSize, pageToken: options.pageToken },
    });
  }

  /** `PATCH /v1/{name}`. */
  patchAgentPool(
    name: string,
    body: unknown,
    options: RequestOptions & { updateMask?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/{name}", { name }, {
      ...options,
      query: { updateMask: options.updateMask },
      body,
    });
  }

  /** `POST /v1/{name}:cancel`. */
  cancelTransferOperation(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:pause`. */
  pauseTransferOperation(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:pause", { name }, { ...options, body });
  }

  /** `POST /v1/{name}:resume`. */
  resumeTransferOperation(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:resume", { name }, { ...options, body });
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new StorageTransferClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageTransferClient {
  return new StorageTransferClient(options);
}
