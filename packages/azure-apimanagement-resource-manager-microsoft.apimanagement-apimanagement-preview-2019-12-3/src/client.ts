/**
 * Zero-dependency TypeScript SDK for the Azure API Management identity
 * provider API (`2019-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-3.json`
 * is implemented and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  ClientSecretContract,
  IdentityProviderContract,
  IdentityProviderCreateContract,
  IdentityProviderList,
  IdentityProviderUpdateParameters,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** Resource manager root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Subscription id used by every operation. */
  subscriptionId: string;
  /** Static bearer token (Azure AD access token). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Azure API version, defaults to `2019-12-01-preview`. */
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

/** Path/query/header/body options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
}

/** Service-level parameters shared by every identity provider operation. */
export interface ServiceScope {
  resourceGroupName: string;
  serviceName: string;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";

function rejectHeaderInjection(value: string): string {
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

/** Typed client for the Azure API Management identity provider API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions) {
    if (!options.subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, { "api-version": this.apiVersion, ...opts.query });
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

  private servicePath(scope: ServiceScope, suffix = ""): string {
    return (
      `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}` +
      `/providers/Microsoft.ApiManagement/service/{serviceName}${suffix}`
    );
  }

  private scopeParams(scope: ServiceScope): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  // ---- operations ---------------------------------------------------------

  /** `GET .../identityProviders` - Lists identity providers of a service. */
  listByService(scope: ServiceScope): Promise<IdentityProviderList> {
    return this.request<IdentityProviderList>("GET", this.servicePath(scope, "/identityProviders"), {
      pathParams: this.scopeParams(scope),
    });
  }

  /** `HEAD .../identityProviders/{identityProviderName}` - Returns the entity tag. */
  async getEntityTag(scope: ServiceScope, identityProviderName: string): Promise<void> {
    await this.request<void>("HEAD", this.servicePath(scope, "/identityProviders/{identityProviderName}"), {
      pathParams: { ...this.scopeParams(scope), identityProviderName },
    });
  }

  /** `GET .../identityProviders/{identityProviderName}` - Gets an identity provider. */
  get(scope: ServiceScope, identityProviderName: string): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>(
      "GET",
      this.servicePath(scope, "/identityProviders/{identityProviderName}"),
      { pathParams: { ...this.scopeParams(scope), identityProviderName } }
    );
  }

  /** `PUT .../identityProviders/{identityProviderName}` - Creates or updates an identity provider. */
  createOrUpdate(
    scope: ServiceScope,
    identityProviderName: string,
    body: IdentityProviderCreateContract,
    ifMatch?: string
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>(
      "PUT",
      this.servicePath(scope, "/identityProviders/{identityProviderName}"),
      {
        pathParams: { ...this.scopeParams(scope), identityProviderName },
        headers: ifMatch ? { "If-Match": ifMatch } : undefined,
        body,
      }
    );
  }

  /** `PATCH .../identityProviders/{identityProviderName}` - Updates an identity provider. */
  async update(
    scope: ServiceScope,
    identityProviderName: string,
    body: IdentityProviderUpdateParameters,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("PATCH", this.servicePath(scope, "/identityProviders/{identityProviderName}"), {
      pathParams: { ...this.scopeParams(scope), identityProviderName },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `DELETE .../identityProviders/{identityProviderName}` - Deletes an identity provider. */
  async delete(scope: ServiceScope, identityProviderName: string, ifMatch: string): Promise<void> {
    await this.request<void>("DELETE", this.servicePath(scope, "/identityProviders/{identityProviderName}"), {
      pathParams: { ...this.scopeParams(scope), identityProviderName },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` - Gets the client secret. */
  listSecrets(scope: ServiceScope, identityProviderName: string): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      this.servicePath(scope, "/identityProviders/{identityProviderName}/listSecrets"),
      { pathParams: { ...this.scopeParams(scope), identityProviderName } }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders",
    operationId: "IdentityProvider_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}/listSecrets",
    operationId: "IdentityProvider_ListSecrets",
  },
];
