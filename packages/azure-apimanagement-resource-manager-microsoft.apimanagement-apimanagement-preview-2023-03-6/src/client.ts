/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity
 * Provider API, version `2023-03-01-preview`.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-6.json`.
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
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Static bearer token. Prefer {@link ApiManagementClientOptions.getToken} for refreshable credentials. */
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

/** Scope of an API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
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

/** Settled HTTP outcome, keeping response headers reachable for `ETag` reads. */
interface RawResult {
  status: number;
  headers: Headers;
  body: unknown;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const IDENTITY_PROVIDERS = `${SERVICE_PATH}/identityProviders`;
const IDENTITY_PROVIDER = `${IDENTITY_PROVIDERS}/{identityProviderName}`;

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management identity provider API. */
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const result = await this.requestRaw(method, pathTemplate, opts);
    return result.body as T;
  }

  /** Same transport as {@link ApiManagementClient.request} but exposes response headers. */
  async requestRaw(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<RawResult> {
    const query = { "api-version": this.apiVersion, ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        const retryable = err instanceof ApiManagementError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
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

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<RawResult> {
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
      if (opts.body instanceof FormData || typeof opts.body === "string") {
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
        return { status: response.status, headers: response.headers, body: parsed };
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

  // ---- IdentityProvider ---------------------------------------------------

  /** `GET .../identityProviders` - Lists a collection of Identity Provider configured in the specified service instance. */
  listByService(scope: ServiceScope): Promise<IdentityProviderList> {
    return this.request<IdentityProviderList>("GET", IDENTITY_PROVIDERS, { pathParams: { ...scope } });
  }

  /** `HEAD .../identityProviders/{identityProviderName}` - Gets the entity state (Etag) version of the identityProvider. */
  async getEntityTag(scope: ServiceScope, identityProviderName: string): Promise<string | null> {
    const result = await this.requestRaw("HEAD", IDENTITY_PROVIDER, {
      pathParams: { ...scope, identityProviderName },
    });
    return result.headers.get("ETag");
  }

  /** `GET .../identityProviders/{identityProviderName}` - Gets the configuration details of the identity Provider. */
  get(scope: ServiceScope, identityProviderName: string): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("GET", IDENTITY_PROVIDER, {
      pathParams: { ...scope, identityProviderName },
    });
  }

  /** `PUT .../identityProviders/{identityProviderName}` - Creates or Updates the IdentityProvider configuration. */
  createOrUpdate(
    scope: ServiceScope,
    identityProviderName: string,
    body: IdentityProviderCreateContract,
    ifMatch?: string
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("PUT", IDENTITY_PROVIDER, {
      pathParams: { ...scope, identityProviderName },
      body,
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    });
  }

  /** `PATCH .../identityProviders/{identityProviderName}` - Updates an existing IdentityProvider configuration. */
  update(
    scope: ServiceScope,
    identityProviderName: string,
    body: IdentityProviderUpdateParameters,
    ifMatch: string
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("PATCH", IDENTITY_PROVIDER, {
      pathParams: { ...scope, identityProviderName },
      body,
      headers: { "If-Match": ifMatch },
    });
  }

  /** `DELETE .../identityProviders/{identityProviderName}` - Deletes the specified identity provider configuration. */
  async delete(scope: ServiceScope, identityProviderName: string, ifMatch: string): Promise<void> {
    await this.request<void>("DELETE", IDENTITY_PROVIDER, {
      pathParams: { ...scope, identityProviderName },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` - Gets the client secret details of the Identity Provider. */
  listSecrets(scope: ServiceScope, identityProviderName: string): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>("POST", `${IDENTITY_PROVIDER}/listSecrets`, {
      pathParams: { ...scope, identityProviderName },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: IDENTITY_PROVIDERS, operationId: "IdentityProvider_ListByService" },
  { method: "HEAD", path: IDENTITY_PROVIDER, operationId: "IdentityProvider_GetEntityTag" },
  { method: "GET", path: IDENTITY_PROVIDER, operationId: "IdentityProvider_Get" },
  { method: "PUT", path: IDENTITY_PROVIDER, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "PATCH", path: IDENTITY_PROVIDER, operationId: "IdentityProvider_Update" },
  { method: "DELETE", path: IDENTITY_PROVIDER, operationId: "IdentityProvider_Delete" },
  { method: "POST", path: `${IDENTITY_PROVIDER}/listSecrets`, operationId: "IdentityProvider_ListSecrets" },
];
