/**
 * Zero-dependency TypeScript SDK for the Workload Manager API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Workload Manager OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/{location}/insights:writeInsight", operationId: "workloadmanager.projects.locations.insights.writeInsight" },
  { method: "DELETE", path: "/v1/{name}", operationId: "workloadmanager.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "workloadmanager.projects.locations.workloadProfiles.get" },
  { method: "POST", path: "/v1/{name}/executions:run", operationId: "workloadmanager.projects.locations.evaluations.executions.run" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "workloadmanager.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "workloadmanager.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "workloadmanager.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/evaluations", operationId: "workloadmanager.projects.locations.evaluations.list" },
  { method: "POST", path: "/v1/{parent}/evaluations", operationId: "workloadmanager.projects.locations.evaluations.create" },
  { method: "GET", path: "/v1/{parent}/executions", operationId: "workloadmanager.projects.locations.evaluations.executions.list" },
  { method: "GET", path: "/v1/{parent}/results", operationId: "workloadmanager.projects.locations.evaluations.executions.results.list" },
  { method: "GET", path: "/v1/{parent}/rules", operationId: "workloadmanager.projects.locations.rules.list" },
  { method: "GET", path: "/v1/{parent}/scannedResources", operationId: "workloadmanager.projects.locations.evaluations.executions.scannedResources.list" },
  { method: "GET", path: "/v1/{parent}/workloadProfiles", operationId: "workloadmanager.projects.locations.workloadProfiles.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** A long-running operation as returned by the Workload Manager API. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: JsonObject;
  response?: JsonObject;
}

/** The `Status` error model used by Google APIs. */
export interface Status extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A Google Cloud location. */
export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
}

/** An evaluation definition. */
export interface Evaluation extends JsonObject {
  name?: string;
  description?: string;
  schedule?: string;
  ruleNames?: string[];
  labels?: Record<string, string>;
}

/** Constructor options for {@link WorkloadManagerClient}. */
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

const DEFAULT_BASE_URL = "https://workloadmanager.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Sanitize a path parameter. Google resource names legitimately contain `/`
 * (e.g. `projects/p1/locations/l1/evaluations/e1`), so each segment is
 * validated and encoded independently; traversal segments are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (/[\\\u0000-\u001f\u007f]/.test(segment) || /%2e|%2f|%5c/i.test(segment)) {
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

/** Typed client for the Workload Manager API (v1). */
export class WorkloadManagerClient {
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

  /** `POST /v1/{location}/insights:writeInsight` (`workloadmanager.projects.locations.insights.writeInsight`). */
  writeInsight(location: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{location}/insights:writeInsight", { location }, { ...options, body });
  }

  /** `DELETE /v1/{name}` (`workloadmanager.projects.locations.operations.delete`). */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, options);
  }

  /** `GET /v1/{name}` (`workloadmanager.projects.locations.workloadProfiles.get`). */
  getWorkloadProfile(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}", { name }, options);
  }

  /** `POST /v1/{name}/executions:run` (`workloadmanager.projects.locations.evaluations.executions.run`). */
  runExecution(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}/executions:run", { name }, { ...options, body });
  }

  /** `GET /v1/{name}/locations` (`workloadmanager.projects.locations.list`). */
  listLocations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/locations", { name }, options);
  }

  /** `GET /v1/{name}/operations` (`workloadmanager.projects.locations.operations.list`). */
  listOperations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/operations", { name }, options);
  }

  /** `POST /v1/{name}:cancel` (`workloadmanager.projects.locations.operations.cancel`). */
  cancelOperation(name: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, { ...options, body });
  }

  /** `GET /v1/{parent}/evaluations` (`workloadmanager.projects.locations.evaluations.list`). */
  listEvaluations(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/evaluations", { parent }, options);
  }

  /** `POST /v1/{parent}/evaluations` (`workloadmanager.projects.locations.evaluations.create`). */
  createEvaluation(parent: string, body: Evaluation, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/evaluations", { parent }, { ...options, body });
  }

  /** `GET /v1/{parent}/executions` (`workloadmanager.projects.locations.evaluations.executions.list`). */
  listExecutions(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/executions", { parent }, options);
  }

  /** `GET /v1/{parent}/results` (`workloadmanager.projects.locations.evaluations.executions.results.list`). */
  listExecutionResults(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/results", { parent }, options);
  }

  /** `GET /v1/{parent}/rules` (`workloadmanager.projects.locations.rules.list`). */
  listRules(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/rules", { parent }, options);
  }

  /** `GET /v1/{parent}/scannedResources` (`workloadmanager.projects.locations.evaluations.executions.scannedResources.list`). */
  listScannedResources(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/scannedResources", { parent }, options);
  }

  /** `GET /v1/{parent}/workloadProfiles` (`workloadmanager.projects.locations.workloadProfiles.list`). */
  listWorkloadProfiles(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/workloadProfiles", { parent }, options);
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

/** Convenience factory mirroring `new WorkloadManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): WorkloadManagerClient {
  return new WorkloadManagerClient(options);
}
