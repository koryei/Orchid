/**
 * Zero-dependency TypeScript SDK for the Google Cloud Workflows API v1beta.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of `specs/valid/apisguru-apis-googleapis.com-workflows-v1beta-openapi.json`
 * is implemented here and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  CreateWorkflowQuery,
  ListLocationsQuery,
  ListLocationsResponse,
  ListOperationsQuery,
  ListOperationsResponse,
  ListWorkflowsQuery,
  ListWorkflowsResponse,
  Operation,
  UpdateWorkflowQuery,
  Workflow,
  WorkflowInput,
  WorkflowQuery,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link WorkflowsClient}. */
export interface WorkflowsClientOptions {
  /** API root, defaults to `https://workflows.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access-token supplier, invoked before every request (refresh friendly). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key appended as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class WorkflowsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "WorkflowsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://workflows.googleapis.com";

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name (`projects/p/locations/l/workflows/w`) one
 * segment at a time, rejecting traversal and control characters while keeping
 * the separating slashes intact.
 */
function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourceName(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof WorkflowsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Workflows API v1beta. */
export class WorkflowsClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: WorkflowsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = { ...opts.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof WorkflowsApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertSafeHeader(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertSafeHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new WorkflowsApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- workflows ----------------------------------------------------------

  /** `GET /v1beta/{name}` - Gets details of a single workflow. */
  getWorkflow(name: string, query: WorkflowQuery = {}): Promise<Workflow> {
    return this.request<Workflow>("GET", "/v1beta/{name}", { pathParams: { name }, query });
  }

  /** `DELETE /v1beta/{name}` - Deletes a workflow and all of its executions. */
  deleteWorkflow(name: string, query: WorkflowQuery = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1beta/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1beta/{name}` - Updates an existing workflow. */
  updateWorkflow(name: string, body: WorkflowInput, query: UpdateWorkflowQuery = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta/{name}", { pathParams: { name }, query, body });
  }

  /** `GET /v1beta/{parent}/workflows` - Lists workflows in a project and location. */
  listWorkflows(parent: string, query: ListWorkflowsQuery = {}): Promise<ListWorkflowsResponse> {
    return this.request<ListWorkflowsResponse>("GET", "/v1beta/{parent}/workflows", { pathParams: { parent }, query });
  }

  /** `POST /v1beta/{parent}/workflows` - Creates a new workflow. */
  createWorkflow(parent: string, body: WorkflowInput, query: CreateWorkflowQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta/{parent}/workflows", { pathParams: { parent }, query, body });
  }

  // ---- locations & operations ---------------------------------------------

  /** `GET /v1beta/{name}/locations` - Lists supported locations for the service. */
  listLocations(name: string, query: ListLocationsQuery = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1beta/{name}/locations", { pathParams: { name }, query });
  }

  /** `GET /v1beta/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, query: ListOperationsQuery = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1beta/{name}/operations", { pathParams: { name }, query });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1beta/{name}", operationId: "workflows.projects.locations.workflows.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "workflows.projects.locations.workflows.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "workflows.projects.locations.workflows.patch" },
  { method: "GET", path: "/v1beta/{name}/locations", operationId: "workflows.projects.locations.list" },
  { method: "GET", path: "/v1beta/{name}/operations", operationId: "workflows.projects.locations.operations.list" },
  { method: "GET", path: "/v1beta/{parent}/workflows", operationId: "workflows.projects.locations.workflows.list" },
  { method: "POST", path: "/v1beta/{parent}/workflows", operationId: "workflows.projects.locations.workflows.create" },
];
