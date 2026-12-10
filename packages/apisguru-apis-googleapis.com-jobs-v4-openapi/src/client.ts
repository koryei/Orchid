/**
 * Zero-dependency TypeScript SDK for the Google Cloud Talent Solution API (v4).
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

/** Constructor options for {@link JobsClient}. */
export interface ClientOptions {
  /** API root; defaults to `https://jobs.googleapis.com`. */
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

/** Operations as `[method, path, operationId]` tuples, in specification order. */
const OPERATIONS: readonly (readonly [string, string, string])[] = [
  ["DELETE", "/v4/{name}", "jobs.projects.tenants.jobs.delete"],
  ["GET", "/v4/{name}", "jobs.projects.tenants.jobs.get"],
  ["PATCH", "/v4/{name}", "jobs.projects.tenants.jobs.patch"],
  ["POST", "/v4/{parent}/clientEvents", "jobs.projects.tenants.clientEvents.create"],
  ["GET", "/v4/{parent}/companies", "jobs.projects.tenants.companies.list"],
  ["POST", "/v4/{parent}/companies", "jobs.projects.tenants.companies.create"],
  ["GET", "/v4/{parent}/jobs", "jobs.projects.tenants.jobs.list"],
  ["POST", "/v4/{parent}/jobs", "jobs.projects.tenants.jobs.create"],
  ["POST", "/v4/{parent}/jobs:batchCreate", "jobs.projects.tenants.jobs.batchCreate"],
  ["POST", "/v4/{parent}/jobs:batchDelete", "jobs.projects.tenants.jobs.batchDelete"],
  ["POST", "/v4/{parent}/jobs:batchUpdate", "jobs.projects.tenants.jobs.batchUpdate"],
  ["POST", "/v4/{parent}/jobs:search", "jobs.projects.tenants.jobs.search"],
  ["POST", "/v4/{parent}/jobs:searchForAlert", "jobs.projects.tenants.jobs.searchForAlert"],
  ["GET", "/v4/{parent}/tenants", "jobs.projects.tenants.list"],
  ["POST", "/v4/{parent}/tenants", "jobs.projects.tenants.create"],
  ["GET", "/v4/{tenant}:completeQuery", "jobs.projects.tenants.completeQuery"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://jobs.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\u0000-\u001f\u007f\\]/;
const DOT_SEGMENT = /(^|\/)\.\.?(\/|$)/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_CHARS.test(raw) || DOT_SEGMENT.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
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
 * Typed client for the Cloud Talent Solution API.
 *
 * @example
 * const client = new JobsClient({ accessToken });
 * const job = await client.getJob("projects/p/tenants/t/jobs/j");
 */
export class JobsClient {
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

  /** `DELETE /v4/{name}` (`jobs.projects.tenants.jobs.delete`). */
  deleteJob(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v4/{name}", { name }, options);
  }

  /** `GET /v4/{name}` (`jobs.projects.tenants.jobs.get`). */
  getJob(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v4/{name}", { name }, options);
  }

  /** `PATCH /v4/{name}` (`jobs.projects.tenants.jobs.patch`). */
  updateJob(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v4/{name}", { name }, { ...options, body });
  }

  /** `POST /v4/{parent}/clientEvents` (`jobs.projects.tenants.clientEvents.create`). */
  createClientEvent(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/clientEvents", { parent }, { ...options, body });
  }

  /** `GET /v4/{parent}/companies` (`jobs.projects.tenants.companies.list`). */
  listCompanies(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v4/{parent}/companies", { parent }, options);
  }

  /** `POST /v4/{parent}/companies` (`jobs.projects.tenants.companies.create`). */
  createCompany(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/companies", { parent }, { ...options, body });
  }

  /** `GET /v4/{parent}/jobs` (`jobs.projects.tenants.jobs.list`). */
  listJobs(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v4/{parent}/jobs", { parent }, options);
  }

  /** `POST /v4/{parent}/jobs` (`jobs.projects.tenants.jobs.create`). */
  createJob(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/jobs", { parent }, { ...options, body });
  }

  /** `POST /v4/{parent}/jobs:batchCreate` (`jobs.projects.tenants.jobs.batchCreate`). */
  batchCreateJobs(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/jobs:batchCreate", { parent }, { ...options, body });
  }

  /** `POST /v4/{parent}/jobs:batchDelete` (`jobs.projects.tenants.jobs.batchDelete`). */
  batchDeleteJobs(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/jobs:batchDelete", { parent }, { ...options, body });
  }

  /** `POST /v4/{parent}/jobs:batchUpdate` (`jobs.projects.tenants.jobs.batchUpdate`). */
  batchUpdateJobs(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/jobs:batchUpdate", { parent }, { ...options, body });
  }

  /** `POST /v4/{parent}/jobs:search` (`jobs.projects.tenants.jobs.search`). */
  searchJobs(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/jobs:search", { parent }, { ...options, body });
  }

  /** `POST /v4/{parent}/jobs:searchForAlert` (`jobs.projects.tenants.jobs.searchForAlert`). */
  searchJobsForAlert(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/jobs:searchForAlert", { parent }, {
      ...options,
      body,
    });
  }

  /** `GET /v4/{parent}/tenants` (`jobs.projects.tenants.list`). */
  listTenants(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v4/{parent}/tenants", { parent }, options);
  }

  /** `POST /v4/{parent}/tenants` (`jobs.projects.tenants.create`). */
  createTenant(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v4/{parent}/tenants", { parent }, { ...options, body });
  }

  /** `GET /v4/{tenant}:completeQuery` (`jobs.projects.tenants.completeQuery`). */
  completeQuery(tenant: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v4/{tenant}:completeQuery", { tenant }, options);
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

/** Convenience factory mirroring `new JobsClient(options)`. */
export function createClient(options: ClientOptions = {}): JobsClient {
  return new JobsClient(options);
}
