/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider resource (API version 2019-12-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-26.json`.
 */
import type {
  ClientSecretContract,
  ErrorResponse,
  OpenIdConnectProviderCollection,
  OpenidConnectProviderContract,
  OpenidConnectProviderContractRequest,
  OpenidConnectProviderUpdateContract,
} from "./types";

/** API version sent as the `api-version` query parameter. */
export const API_VERSION = "2019-12-01-preview";

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link OpenIdConnectProviderClient}. */
export interface OpenIdConnectProviderClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link OpenIdConnectProviderClientOptions.getToken} for refreshable credentials. */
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
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Query options accepted by the paged list operation. */
export interface ListByServiceOptions {
  /** OData filter expression, e.g. `name eq 'contoso'`. */
  filter?: string;
  /** Maximum number of resources to return. */
  top?: number;
  /** Number of resources to skip. */
  skip?: number;
}

/** ETag wrapper returned by the `HEAD` entity-state operation. */
export interface EntityTagResponse {
  readonly etag?: string;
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

  /** The parsed `ErrorResponse` payload, when the service returned one. */
  get errorResponse(): ErrorResponse | undefined {
    if (this.body && typeof this.body === "object") {
      return this.body as ErrorResponse;
    }
    return undefined;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS_PATH = `${SERVICE_PATH}/openidConnectProviders`;
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;

/** Typed client for the API Management OpenID Connect Provider resource. */
export class OpenIdConnectProviderClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: OpenIdConnectProviderClientOptions = {}) {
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
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      if (response.ok) {
        if (method === "HEAD") {
          const etag = response.headers.get("ETag");
          return (etag === null ? {} : { etag }) as T;
        }
        const text = await response.text();
        return parseBody(text) as T;
      }
      const text = await response.text();
      const parsed = parseBody(text);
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

  private service(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string
  ): Record<string, string> {
    return { subscriptionId, resourceGroupName, serviceName };
  }

  // ---- openid connect providers ------------------------------------------

  /** `GET .../openidConnectProviders` - Lists all OpenID Connect Providers of a service. */
  listByService(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    options: ListByServiceOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    return this.request<OpenIdConnectProviderCollection>("GET", PROVIDERS_PATH, {
      pathParams: this.service(subscriptionId, resourceGroupName, serviceName),
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        "api-version": API_VERSION,
      },
    });
  }

  /** `HEAD .../openidConnectProviders/{opid}` - Gets the entity state (ETag) of a provider. */
  getEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    opid: string
  ): Promise<EntityTagResponse> {
    return this.request<EntityTagResponse>("HEAD", PROVIDER_PATH, {
      pathParams: { ...this.service(subscriptionId, resourceGroupName, serviceName), opid },
      query: { "api-version": API_VERSION },
    });
  }

  /** `GET .../openidConnectProviders/{opid}` - Gets a specific OpenID Connect Provider. */
  get(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    opid: string
  ): Promise<OpenidConnectProviderContract> {
    return this.request<OpenidConnectProviderContract>("GET", PROVIDER_PATH, {
      pathParams: { ...this.service(subscriptionId, resourceGroupName, serviceName), opid },
      query: { "api-version": API_VERSION },
    });
  }

  /** `PUT .../openidConnectProviders/{opid}` - Creates or updates an OpenID Connect Provider. */
  createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    opid: string,
    body: OpenidConnectProviderContractRequest,
    ifMatch?: string
  ): Promise<OpenidConnectProviderContract> {
    return this.request<OpenidConnectProviderContract>("PUT", PROVIDER_PATH, {
      pathParams: { ...this.service(subscriptionId, resourceGroupName, serviceName), opid },
      query: { "api-version": API_VERSION },
      body,
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
    });
  }

  /** `PATCH .../openidConnectProviders/{opid}` - Updates an existing OpenID Connect Provider. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    opid: string,
    body: OpenidConnectProviderUpdateContract,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("PATCH", PROVIDER_PATH, {
      pathParams: { ...this.service(subscriptionId, resourceGroupName, serviceName), opid },
      query: { "api-version": API_VERSION },
      body,
      headers: { "If-Match": ifMatch },
    });
  }

  /** `DELETE .../openidConnectProviders/{opid}` - Deletes an OpenID Connect Provider. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    opid: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", PROVIDER_PATH, {
      pathParams: { ...this.service(subscriptionId, resourceGroupName, serviceName), opid },
      query: { "api-version": API_VERSION },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../openidConnectProviders/{opid}/listSecrets` - Gets the client secret of a provider. */
  listSecrets(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    opid: string
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>("POST", `${PROVIDER_PATH}/listSecrets`, {
      pathParams: { ...this.service(subscriptionId, resourceGroupName, serviceName), opid },
      query: { "api-version": API_VERSION },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: PROVIDERS_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "POST", path: `${PROVIDER_PATH}/listSecrets`, operationId: "OpenIdConnectProvider_ListSecrets" },
];
