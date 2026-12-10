/**
 * Zero-dependency TypeScript SDK for the Workflow Executions API (v1beta).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% manifest of the actions in the Workflow Executions OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "workflowexecutions.projects.locations.workflows.executions.get",
  },
  {
    method: "POST",
    path: "/v1beta/{name}:cancel",
    operationId: "workflowexecutions.projects.locations.workflows.executions.cancel",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/executions",
    operationId: "workflowexecutions.projects.locations.workflows.executions.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/executions",
    operationId: "workflowexecutions.projects.locations.workflows.executions.create",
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

/** Execution view selector accepted by the get and list methods. */
export type ExecutionView = "EXECUTION_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** State of an execution. */
export type ExecutionState =
  | "STATE_UNSPECIFIED"
  | "ACTIVE"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "UNAVAILABLE"
  | "QUEUED";

/** Call logging level of an execution. */
export type CallLogLevel = "CALL_LOG_LEVEL_UNSPECIFIED" | "LOG_ALL_CALLS" | "LOG_ERRORS_ONLY";

/** Position inside a stack trace element. */
export interface Position {
  readonly column?: string;
  readonly length?: string;
  readonly line?: string;
}

/** A single stack frame where an error occurred. */
export interface StackTraceElement {
  readonly position?: Position;
  readonly routine?: string;
  readonly step?: string;
}

/** Collection of stack frames for an error. */
export interface StackTrace {
  readonly elements?: readonly StackTraceElement[];
}

/** Why an execution terminated abnormally. */
export interface ExecutionError {
  readonly context?: string;
  readonly payload?: string;
  readonly stackTrace?: StackTrace;
}

/** A workflow step being executed. */
export interface Step {
  readonly routine?: string;
  readonly step?: string;
}

/** Current status of an execution. */
export interface ExecutionStatus {
  readonly currentSteps?: readonly Step[];
}

/** A running instance of a workflow. */
export interface Execution {
  readonly argument?: string;
  readonly callLogLevel?: CallLogLevel;
  readonly endTime?: string;
  readonly error?: ExecutionError;
  readonly name?: string;
  readonly result?: string;
  readonly startTime?: string;
  readonly state?: ExecutionState;
  readonly status?: ExecutionStatus;
  readonly workflowRevisionId?: string;
}

/** Response of the list method. */
export interface ListExecutionsResponse {
  readonly executions?: readonly Execution[];
  readonly nextPageToken?: string;
}

/** Constructor options for {@link WorkflowExecutionsClient}. */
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

const DEFAULT_BASE_URL = "https://workflowexecutions.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._:@{}~+-]*$/;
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
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      if (segment === "." || segment === ".." || !SAFE_SEGMENT.test(segment)) {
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
 * Typed client for the Workflow Executions API (v1beta).
 *
 * @example
 * const client = new WorkflowExecutionsClient({ accessToken });
 * const execution = await client.getExecution("projects/p/locations/l/workflows/w/executions/e");
 */
export class WorkflowExecutionsClient {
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

  /** `GET /v1beta/{name}` (`workflowexecutions.projects.locations.workflows.executions.get`). */
  getExecution(name: string, view?: ExecutionView, options: RequestOptions = {}): Promise<Execution> {
    return this.request<Execution>(
      "GET",
      "/v1beta/{name}",
      { name },
      { ...options, query: { view, ...options.query } }
    );
  }

  /** `POST /v1beta/{name}:cancel` (`workflowexecutions.projects.locations.workflows.executions.cancel`). */
  cancelExecution(name: string, options: RequestOptions = {}): Promise<Execution> {
    return this.request<Execution>(
      "POST",
      "/v1beta/{name}:cancel",
      { name },
      { ...options, body: options.body ?? {} }
    );
  }

  /** `GET /v1beta/{parent}/executions` (`workflowexecutions.projects.locations.workflows.executions.list`). */
  listExecutions(
    parent: string,
    params: { pageSize?: number; pageToken?: string; view?: ExecutionView } = {},
    options: RequestOptions = {}
  ): Promise<ListExecutionsResponse> {
    return this.request<ListExecutionsResponse>(
      "GET",
      "/v1beta/{parent}/executions",
      { parent },
      {
        ...options,
        query: {
          pageSize: params.pageSize,
          pageToken: params.pageToken,
          view: params.view,
          ...options.query,
        },
      }
    );
  }

  /** `POST /v1beta/{parent}/executions` (`workflowexecutions.projects.locations.workflows.executions.create`). */
  createExecution(
    parent: string,
    execution: Execution = {},
    options: RequestOptions = {}
  ): Promise<Execution> {
    return this.request<Execution>(
      "POST",
      "/v1beta/{parent}/executions",
      { parent },
      { ...options, body: options.body ?? execution }
    );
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

/** Convenience factory mirroring `new WorkflowExecutionsClient(options)`. */
export function createClient(options: ClientOptions = {}): WorkflowExecutionsClient {
  return new WorkflowExecutionsClient(options);
}
