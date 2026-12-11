/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend API
 * (2023-05-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-22.json`.
 */
import type {
  BackendCollection,
  BackendContract,
  BackendReconnectContract,
  BackendUpdateParameters,
  ListBackendsOptions,
  MutationOptions,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementBackendClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value, defaults to `2023-05-01-preview`. */
  apiVersion?: string;
  /** Static bearer token. */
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
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";

function safeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
    return encodePathValue(String(value));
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
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management Backend API. */
export class ApiManagementBackendClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(
      this.baseUrl,
      pathTemplate,
      opts.pathParams,
      { "api-version": this.apiVersion, ...opts.query }
    );
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, safeHeaderValue(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", safeHeaderValue(`Bearer ${bearer}`));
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
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET /.../backends` - Lists a collection of backends in the service instance. */
  listBackends(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    options: ListBackendsOptions = {}
  ): Promise<BackendCollection> {
    return this.request<BackendCollection>("GET", BACKENDS_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName },
      query: { $filter: options.filter, $top: options.top, $skip: options.skip },
    });
  }

  /** `HEAD /.../backends/{backendId}` - Gets the entity state (Etag) version of a backend. */
  async getBackendEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    backendId: string
  ): Promise<{ etag: string | null }> {
    const url = buildUrl(this.baseUrl, BACKEND_PATH, { subscriptionId, resourceGroupName, serviceName, backendId }, {
      "api-version": this.apiVersion,
    });
    const response = await this.fetchFn(url, {
      method: "HEAD",
      headers: await this.authHeaders(),
    });
    if (!response.ok) {
      throw new ApiManagementError(`HTTP ${response.status} for HEAD ${url}`, response.status, undefined);
    }
    return { etag: response.headers.get("ETag") };
  }

  /** `GET /.../backends/{backendId}` - Gets the details of the specified backend. */
  getBackend(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    backendId: string
  ): Promise<BackendContract> {
    return this.request<BackendContract>("GET", BACKEND_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, backendId },
    });
  }

  /** `PUT /.../backends/{backendId}` - Creates or updates a backend. */
  createOrUpdateBackend(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    backendId: string,
    body: BackendContract,
    options: MutationOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>("PUT", BACKEND_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, backendId },
      body,
      headers: ifMatchHeader(options),
    });
  }

  /** `PATCH /.../backends/{backendId}` - Updates an existing backend. */
  updateBackend(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    backendId: string,
    body: BackendUpdateParameters,
    options: MutationOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>("PATCH", BACKEND_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, backendId },
      body,
      headers: ifMatchHeader(options),
    });
  }

  /** `DELETE /.../backends/{backendId}` - Deletes the specified backend. */
  async deleteBackend(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    backendId: string,
    options: MutationOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", BACKEND_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, backendId },
      headers: ifMatchHeader(options),
    });
  }

  /** `POST /.../backends/{backendId}/reconnect` - Notifies the gateway to reconnect to the backend. */
  async reconnectBackend(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    backendId: string,
    body: BackendReconnectContract = {}
  ): Promise<void> {
    await this.request<void>("POST", `${BACKEND_PATH}/reconnect`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, backendId },
      body,
    });
  }

  private async authHeaders(): Promise<Headers> {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeaderValue(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", safeHeaderValue(`Bearer ${bearer}`));
    }
    return headers;
  }
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PREFIX}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;

function ifMatchHeader(options: MutationOptions): Record<string, string> | undefined {
  return options.ifMatch ? { "If-Match": options.ifMatch } : undefined;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: BACKENDS_PATH, operationId: "Backend_ListByService" },
  { method: "HEAD", path: BACKEND_PATH, operationId: "Backend_GetEntityTag" },
  { method: "GET", path: BACKEND_PATH, operationId: "Backend_Get" },
  { method: "PUT", path: BACKEND_PATH, operationId: "Backend_CreateOrUpdate" },
  { method: "PATCH", path: BACKEND_PATH, operationId: "Backend_Update" },
  { method: "DELETE", path: BACKEND_PATH, operationId: "Backend_Delete" },
  { method: "POST", path: `${BACKEND_PATH}/reconnect`, operationId: "Backend_Reconnect" },
];
