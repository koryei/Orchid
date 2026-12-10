/**
 * Zero-dependency TypeScript SDK for the Google Cloud Runtime Configuration
 * API v1beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi.json`.
 */
import type {
  CommonQueryParams,
  CreateConfigOptions,
  CreateVariableOptions,
  CreateWaiterOptions,
  DeleteWaiterOptions,
  Empty,
  GetIamPolicyOptions,
  ListConfigsOptions,
  ListConfigsResponse,
  ListVariablesOptions,
  ListVariablesResponse,
  ListWaitersOptions,
  ListWaitersResponse,
  Operation,
  Policy,
  QueryValue,
  RuntimeConfig,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  Variable,
  Waiter,
  WatchVariableRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link RuntimeConfigClient}. */
export interface RuntimeConfigClientOptions {
  /** API root, defaults to `https://runtimeconfig.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class RuntimeConfigApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RuntimeConfigApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://runtimeconfig.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name (`projects/p/configs/c`) segment by segment.
 * Rejects empty segments, traversal sequences and raw CR/LF.
 */
function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      if (segment.includes("\\") || /%2e/i.test(segment)) {
        throw new Error(`Unsafe path parameter: ${raw}`);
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
  pathParams?: Record<string, string>,
  query?: Record<string, QueryValue>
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
    return encodeResourceName(value);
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
  if (err instanceof RuntimeConfigApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Runtime Configuration API v1beta1. */
export class RuntimeConfigClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: RuntimeConfigClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof RuntimeConfigApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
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
      const error = new RuntimeConfigApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- single-resource methods --------------------------------------------

  /** `DELETE /v1beta1/{name}` - Deletes the waiter with the specified name. */
  deleteWaiter(name: string, options: DeleteWaiterOptions = {}): Promise<Empty> {
    const { recursive, ...query } = options;
    return this.request<Empty>("DELETE", "/v1beta1/{name}", {
      pathParams: { name },
      query: { recursive, ...query },
    });
  }

  /** `GET /v1beta1/{name}` - Gets information about a single waiter. */
  getWaiter(name: string, options: CommonQueryParams = {}): Promise<Waiter> {
    return this.request<Waiter>("GET", "/v1beta1/{name}", { pathParams: { name }, query: options });
  }

  /** `PUT /v1beta1/{name}` - Updates an existing variable with a new value. */
  updateVariable(name: string, body: Variable, options: CommonQueryParams = {}): Promise<Variable> {
    return this.request<Variable>("PUT", "/v1beta1/{name}", {
      pathParams: { name },
      query: options,
      body,
    });
  }

  /** `POST /v1beta1/{name}:watch` - Watches a variable and waits for a change. */
  watchVariable(
    name: string,
    body: WatchVariableRequest = {},
    options: CommonQueryParams = {}
  ): Promise<Variable> {
    return this.request<Variable>("POST", "/v1beta1/{name}:watch", {
      pathParams: { name },
      query: options,
      body,
    });
  }

  // ---- variables ----------------------------------------------------------

  /** `GET /v1beta1/{parent}/variables` - Lists variables within a configuration. */
  listVariables(parent: string, options: ListVariablesOptions = {}): Promise<ListVariablesResponse> {
    const { filter, pageSize, pageToken, returnValues, ...query } = options;
    return this.request<ListVariablesResponse>("GET", "/v1beta1/{parent}/variables", {
      pathParams: { parent },
      query: { filter, pageSize, pageToken, returnValues, ...query },
    });
  }

  /** `POST /v1beta1/{parent}/variables` - Creates a variable within a configuration. */
  createVariable(parent: string, body: Variable, options: CreateVariableOptions = {}): Promise<Variable> {
    const { requestId, ...query } = options;
    return this.request<Variable>("POST", "/v1beta1/{parent}/variables", {
      pathParams: { parent },
      query: { requestId, ...query },
      body,
    });
  }

  // ---- configs ------------------------------------------------------------

  /** `GET /v1beta1/{parent}/configs` - Lists all RuntimeConfig resources within a project. */
  listConfigs(parent: string, options: ListConfigsOptions = {}): Promise<ListConfigsResponse> {
    const { pageSize, pageToken, ...query } = options;
    return this.request<ListConfigsResponse>("GET", "/v1beta1/{parent}/configs", {
      pathParams: { parent },
      query: { pageSize, pageToken, ...query },
    });
  }

  /** `POST /v1beta1/{parent}/configs` - Creates a new RuntimeConfig resource. */
  createConfig(parent: string, body: RuntimeConfig, options: CreateConfigOptions = {}): Promise<RuntimeConfig> {
    const { requestId, ...query } = options;
    return this.request<RuntimeConfig>("POST", "/v1beta1/{parent}/configs", {
      pathParams: { parent },
      query: { requestId, ...query },
      body,
    });
  }

  // ---- waiters collection -------------------------------------------------

  /** `GET /v1beta1/{parent}/waiters` - Lists waiters within the given configuration. */
  listWaiters(parent: string, options: ListWaitersOptions = {}): Promise<ListWaitersResponse> {
    const { pageSize, pageToken, ...query } = options;
    return this.request<ListWaitersResponse>("GET", "/v1beta1/{parent}/waiters", {
      pathParams: { parent },
      query: { pageSize, pageToken, ...query },
    });
  }

  /** `POST /v1beta1/{parent}/waiters` - Creates a Waiter resource. */
  createWaiter(parent: string, body: Waiter, options: CreateWaiterOptions = {}): Promise<Operation> {
    const { requestId, ...query } = options;
    return this.request<Operation>("POST", "/v1beta1/{parent}/waiters", {
      pathParams: { parent },
      query: { requestId, ...query },
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1beta1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(resource: string, options: GetIamPolicyOptions = {}): Promise<Policy> {
    const { "options.requestedPolicyVersion": requestedPolicyVersion, ...query } = options;
    return this.request<Policy>("GET", "/v1beta1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: { "options.requestedPolicyVersion": requestedPolicyVersion, ...query },
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - Sets the access control policy on a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: CommonQueryParams = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: options,
      body,
    });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - Returns permissions a caller has. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: CommonQueryParams = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: options,
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "runtimeconfig.projects.configs.waiters.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "runtimeconfig.projects.configs.waiters.get" },
  { method: "PUT", path: "/v1beta1/{name}", operationId: "runtimeconfig.projects.configs.variables.update" },
  { method: "POST", path: "/v1beta1/{name}:watch", operationId: "runtimeconfig.projects.configs.variables.watch" },
  { method: "GET", path: "/v1beta1/{parent}/configs", operationId: "runtimeconfig.projects.configs.list" },
  { method: "POST", path: "/v1beta1/{parent}/configs", operationId: "runtimeconfig.projects.configs.create" },
  {
    method: "GET",
    path: "/v1beta1/{parent}/variables",
    operationId: "runtimeconfig.projects.configs.variables.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/variables",
    operationId: "runtimeconfig.projects.configs.variables.create",
  },
  { method: "GET", path: "/v1beta1/{parent}/waiters", operationId: "runtimeconfig.projects.configs.waiters.list" },
  { method: "POST", path: "/v1beta1/{parent}/waiters", operationId: "runtimeconfig.projects.configs.waiters.create" },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "runtimeconfig.projects.configs.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "runtimeconfig.projects.configs.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "runtimeconfig.projects.configs.waiters.testIamPermissions",
  },
];
