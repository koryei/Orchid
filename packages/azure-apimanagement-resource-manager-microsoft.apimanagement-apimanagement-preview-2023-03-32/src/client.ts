/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * private endpoint connection API (2023-03-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-32.json`.
 */
import type {
  PrivateEndpointConnection,
  PrivateEndpointConnectionListResult,
  PrivateEndpointConnectionRequest,
  PrivateLinkResource,
  PrivateLinkResourceListResult,
  ServiceScope,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token for ARM. Prefer {@link ApiManagementClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** ARM api-version, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";

function guardHeaderValue(value: string): string {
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

const CONNECTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections";
const LINK_RESOURCES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateLinkResources";

/** Typed client for Azure API Management private endpoint connections. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private scopeQuery(): Record<string, string> {
    return { "api-version": this.apiVersion };
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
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
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, guardHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, guardHeaderValue(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", guardHeaderValue(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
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

  // ---- private endpoint connections --------------------------------------

  /** `GET .../privateEndpointConnections` - Lists all private endpoint connections of the service. */
  listByService(scope: ServiceScope): Promise<PrivateEndpointConnectionListResult> {
    return this.request<PrivateEndpointConnectionListResult>("GET", CONNECTIONS, {
      pathParams: { ...scope },
      query: this.scopeQuery(),
    });
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}` - Gets one connection. */
  getByName(scope: ServiceScope, privateEndpointConnectionName: string): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>("GET", `${CONNECTIONS}/{privateEndpointConnectionName}`, {
      pathParams: { ...scope, privateEndpointConnectionName },
      query: this.scopeQuery(),
    });
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}` - Creates or updates a connection. */
  createOrUpdate(
    scope: ServiceScope,
    privateEndpointConnectionName: string,
    body: PrivateEndpointConnectionRequest
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>("PUT", `${CONNECTIONS}/{privateEndpointConnectionName}`, {
      pathParams: { ...scope, privateEndpointConnectionName },
      query: this.scopeQuery(),
      body,
    });
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}` - Deletes a connection. */
  async delete(scope: ServiceScope, privateEndpointConnectionName: string): Promise<void> {
    await this.request<void>("DELETE", `${CONNECTIONS}/{privateEndpointConnectionName}`, {
      pathParams: { ...scope, privateEndpointConnectionName },
      query: this.scopeQuery(),
    });
  }

  // ---- private link resources --------------------------------------------

  /** `GET .../privateLinkResources` - Lists the private link resources. */
  listPrivateLinkResources(scope: ServiceScope): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>("GET", LINK_RESOURCES, {
      pathParams: { ...scope },
      query: this.scopeQuery(),
    });
  }

  /** `GET .../privateLinkResources/{privateLinkSubResourceName}` - Gets one private link resource. */
  getPrivateLinkResource(scope: ServiceScope, privateLinkSubResourceName: string): Promise<PrivateLinkResource> {
    return this.request<PrivateLinkResource>("GET", `${LINK_RESOURCES}/{privateLinkSubResourceName}`, {
      pathParams: { ...scope, privateLinkSubResourceName },
      query: this.scopeQuery(),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: CONNECTIONS, operationId: "PrivateEndpointConnection_ListByService" },
  { method: "GET", path: `${CONNECTIONS}/{privateEndpointConnectionName}`, operationId: "PrivateEndpointConnection_GetByName" },
  { method: "PUT", path: `${CONNECTIONS}/{privateEndpointConnectionName}`, operationId: "PrivateEndpointConnection_CreateOrUpdate" },
  { method: "DELETE", path: `${CONNECTIONS}/{privateEndpointConnectionName}`, operationId: "PrivateEndpointConnection_Delete" },
  { method: "GET", path: LINK_RESOURCES, operationId: "PrivateEndpointConnection_ListPrivateLinkResources" },
  { method: "GET", path: `${LINK_RESOURCES}/{privateLinkSubResourceName}`, operationId: "PrivateEndpointConnection_GetPrivateLinkResource" },
];
