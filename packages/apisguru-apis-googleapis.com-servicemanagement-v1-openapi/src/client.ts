/**
 * Zero-dependency TypeScript SDK for the Google Service Management API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-googleapis.com-servicemanagement-v1-openapi.json`
 * is implemented and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  GenerateConfigReportRequest,
  GenerateConfigReportResponse,
  GetIamPolicyRequest,
  ListOperationsResponse,
  ListServiceConfigsResponse,
  ListServiceRolloutsResponse,
  ListServicesResponse,
  ManagedService,
  Operation,
  Policy,
  Rollout,
  ServiceConfig,
  SetIamPolicyRequest,
  StandardQuery,
  SubmitConfigSourceRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query string values accepted by every method. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Shared per-call options for the low-level transport. */
export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ServiceManagementClient}. */
export interface ServiceManagementClientOptions {
  /** API root, defaults to `https://servicemanagement.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  accessToken?: string;
  /** Async token supplier, invoked before every request (supports refresh). */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** Operations list filters. */
export type ListOperationsParams = StandardQuery & {
  filter?: string;
  name?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Managed services list filters. */
export type ListServicesParams = StandardQuery & {
  consumerId?: string;
  pageSize?: number;
  pageToken?: string;
  producerProjectId?: string;
};

/** Configuration history list filters. */
export type ListServiceConfigsParams = StandardQuery & {
  pageSize?: number;
  pageToken?: string;
};

/** Rollout history list filters. */
export type ListServiceRolloutsParams = StandardQuery & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Configuration view selector (`BASIC` or `FULL`). */
export type GetConfigViewParams = StandardQuery & {
  view?: "BASIC" | "FULL";
};

/** Config id plus view selector for `configs.get`. */
export type GetServiceConfigParams = GetConfigViewParams & {
  configId?: string;
};

/** Error thrown for any non-2xx response or transport failure. */
export class ServiceManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ServiceManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://servicemanagement.googleapis.com";

const unsafeChars = /[\r\n\u0000-\u001f\u007f]/;

function guardHeader(value: string): string {
  if (unsafeChars.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  return value;
}

/**
 * Percent-encodes a path parameter segment by segment, so multi-segment
 * resource names (`operations/abc`, `services/foo.googleapis.com`) survive
 * while `..`, backslashes and raw `%` escapes are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (unsafeChars.test(raw) || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Path traversal is not allowed in path parameters: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the base URL and appends query values,
 * rejecting inputs that could escape the configured origin (SSRF defence).
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string>, query?: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(value);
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Service Management API v1. */
export class ServiceManagementClient {
  readonly baseUrl: string;
  private readonly accessToken?: string;
  private readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ServiceManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}, pathParams?: Record<string, string>): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const retryable = err instanceof ServiceManagementError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
          throw err;
        }
        const hinted = err instanceof ServiceManagementError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, guardHeader(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, guardHeader(value));
    }
    const bearer = this.accessToken ?? (this.getAccessToken ? await this.getAccessToken() : undefined);
    if (bearer) {
      headers.set("Authorization", guardHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new ServiceManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /v1/operations` - Lists service operations matching a filter. */
  listOperations(params: ListOperationsParams = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/operations", { query: params });
  }

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, params: StandardQuery = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { query: params }, { name });
  }

  // ---- managed services ---------------------------------------------------

  /** `GET /v1/services` - Lists managed services. */
  listServices(params: ListServicesParams = {}): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>("GET", "/v1/services", { query: params });
  }

  /** `POST /v1/services` - Creates a new managed service. */
  createService(body: ManagedService, params: StandardQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/services", { query: params, body });
  }

  /** `GET /v1/services/{serviceName}` - Gets a managed service. */
  getService(serviceName: string, params: StandardQuery = {}): Promise<ManagedService> {
    return this.request<ManagedService>("GET", "/v1/services/{serviceName}", { query: params }, { serviceName });
  }

  /** `DELETE /v1/services/{serviceName}` - Soft-deletes a managed service. */
  deleteService(serviceName: string, params: StandardQuery = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/services/{serviceName}", { query: params }, { serviceName });
  }

  /** `POST /v1/services/{serviceName}:undelete` - Revives a deleted service. */
  undeleteService(serviceName: string, params: StandardQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/services/{serviceName}:undelete", { query: params }, { serviceName });
  }

  /** `POST /v1/services:generateConfigReport` - Diffs two service configurations. */
  generateConfigReport(body: GenerateConfigReportRequest, params: StandardQuery = {}): Promise<GenerateConfigReportResponse> {
    return this.request<GenerateConfigReportResponse>("POST", "/v1/services:generateConfigReport", { query: params, body });
  }

  // ---- service configuration ----------------------------------------------

  /** `GET /v1/services/{serviceName}/config` - Gets the current configuration. */
  getConfig(serviceName: string, params: GetServiceConfigParams = {}): Promise<ServiceConfig> {
    const { configId, view, ...rest } = params;
    const query: QueryParams = { ...rest };
    if (configId !== undefined) query["configId"] = configId;
    if (view !== undefined) query["view"] = view;
    return this.request<ServiceConfig>("GET", "/v1/services/{serviceName}/config", { query }, { serviceName });
  }

  /** `GET /v1/services/{serviceName}/configs` - Lists the configuration history. */
  listServiceConfigs(serviceName: string, params: ListServiceConfigsParams = {}): Promise<ListServiceConfigsResponse> {
    return this.request<ListServiceConfigsResponse>(
      "GET",
      "/v1/services/{serviceName}/configs",
      { query: params },
      { serviceName }
    );
  }

  /** `POST /v1/services/{serviceName}/configs` - Stores a new configuration. */
  createServiceConfig(serviceName: string, body: ServiceConfig, params: StandardQuery = {}): Promise<ServiceConfig> {
    return this.request<ServiceConfig>("POST", "/v1/services/{serviceName}/configs", { query: params, body }, { serviceName });
  }

  /** `GET /v1/services/{serviceName}/configs/{configId}` - Gets one configuration version. */
  getServiceConfig(serviceName: string, configId: string, params: GetConfigViewParams = {}): Promise<ServiceConfig> {
    return this.request<ServiceConfig>(
      "GET",
      "/v1/services/{serviceName}/configs/{configId}",
      { query: params },
      { serviceName, configId }
    );
  }

  /** `POST /v1/services/{serviceName}/configs:submit` - Compiles source files into a configuration. */
  submitConfigSource(serviceName: string, body: SubmitConfigSourceRequest, params: StandardQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/services/{serviceName}/configs:submit", { query: params, body }, { serviceName });
  }

  // ---- rollouts -----------------------------------------------------------

  /** `GET /v1/services/{serviceName}/rollouts` - Lists the rollout history. */
  listServiceRollouts(serviceName: string, params: ListServiceRolloutsParams = {}): Promise<ListServiceRolloutsResponse> {
    return this.request<ListServiceRolloutsResponse>(
      "GET",
      "/v1/services/{serviceName}/rollouts",
      { query: params },
      { serviceName }
    );
  }

  /** `POST /v1/services/{serviceName}/rollouts` - Creates a configuration rollout. */
  createServiceRollout(serviceName: string, body: Rollout, params: StandardQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/services/{serviceName}/rollouts", { query: params, body }, { serviceName });
  }

  /** `GET /v1/services/{serviceName}/rollouts/{rolloutId}` - Gets one rollout. */
  getServiceRollout(serviceName: string, rolloutId: string, params: StandardQuery = {}): Promise<Rollout> {
    return this.request<Rollout>(
      "GET",
      "/v1/services/{serviceName}/rollouts/{rolloutId}",
      { query: params },
      { serviceName, rolloutId }
    );
  }

  // ---- consumer IAM -------------------------------------------------------

  /** `POST /v1/{resource}:getIamPolicy` - Reads the access control policy of a resource. */
  getIamPolicy(resource: string, body: GetIamPolicyRequest = {}, params: StandardQuery = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:getIamPolicy", { query: params, body }, { resource });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Replaces the access control policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, params: StandardQuery = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { query: params, body }, { resource });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the permissions a caller holds. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest, params: StandardQuery = {}): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { query: params, body },
      { resource }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/operations", operationId: "servicemanagement.operations.list" },
  { method: "GET", path: "/v1/{name}", operationId: "servicemanagement.operations.get" },
  { method: "GET", path: "/v1/services", operationId: "servicemanagement.services.list" },
  { method: "POST", path: "/v1/services", operationId: "servicemanagement.services.create" },
  { method: "GET", path: "/v1/services/{serviceName}", operationId: "servicemanagement.services.get" },
  { method: "DELETE", path: "/v1/services/{serviceName}", operationId: "servicemanagement.services.delete" },
  { method: "POST", path: "/v1/services/{serviceName}:undelete", operationId: "servicemanagement.services.undelete" },
  { method: "GET", path: "/v1/services/{serviceName}/config", operationId: "servicemanagement.services.getConfig" },
  { method: "GET", path: "/v1/services/{serviceName}/configs", operationId: "servicemanagement.services.configs.list" },
  { method: "POST", path: "/v1/services/{serviceName}/configs", operationId: "servicemanagement.services.configs.create" },
  { method: "GET", path: "/v1/services/{serviceName}/configs/{configId}", operationId: "servicemanagement.services.configs.get" },
  { method: "POST", path: "/v1/services/{serviceName}/configs:submit", operationId: "servicemanagement.services.configs.submit" },
  { method: "GET", path: "/v1/services/{serviceName}/rollouts", operationId: "servicemanagement.services.rollouts.list" },
  { method: "POST", path: "/v1/services/{serviceName}/rollouts", operationId: "servicemanagement.services.rollouts.create" },
  { method: "GET", path: "/v1/services/{serviceName}/rollouts/{rolloutId}", operationId: "servicemanagement.services.rollouts.get" },
  { method: "POST", path: "/v1/services:generateConfigReport", operationId: "servicemanagement.services.generateConfigReport" },
  { method: "POST", path: "/v1/{resource}:getIamPolicy", operationId: "servicemanagement.services.consumers.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "servicemanagement.services.consumers.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "servicemanagement.services.consumers.testIamPermissions" },
];
