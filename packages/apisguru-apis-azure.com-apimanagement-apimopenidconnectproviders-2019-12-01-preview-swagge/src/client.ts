/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider service
 * (`apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2019-12-01-preview-swagge`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS_PATH = `${SERVICE_BASE}/openidConnectProviders`;
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;
const PROVIDER_SECRETS_PATH = `${PROVIDER_PATH}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROVIDERS_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "POST", path: PROVIDER_SECRETS_PATH, operationId: "OpenIdConnectProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** OpenID Connect Provider contract properties. */
export interface OpenidConnectProviderContractProperties {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly metadataEndpoint?: string;
}

/** OpenId Connect Provider details. */
export interface OpenidConnectProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: OpenidConnectProviderContractProperties;
}

/** Parameters supplied to the Update OpenID Connect Provider operation. */
export interface OpenidConnectProviderUpdateContractProperties {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly metadataEndpoint?: string;
}

/** Update payload for an OpenID Connect Provider. */
export interface OpenidConnectProviderUpdateContract {
  readonly properties?: OpenidConnectProviderUpdateContractProperties;
}

/** Paged OpenIdProviders list representation. */
export interface OpenIdConnectProviderCollection {
  readonly nextLink?: string;
  readonly value?: readonly OpenidConnectProviderContract[];
}

/** Client or app secret used in IdentityProviders, Aad, OpenID or OAuth. */
export interface OpenidConnectProviderSecretsContract {
  readonly clientSecret?: string;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the OpenID Connect Provider entity routes. */
export interface OpenIdConnectParams extends ServiceParams {
  readonly opid: string;
}

/** OData paging parameters accepted by the list operation. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function providerPathParams(params: OpenIdConnectParams): Record<string, PathValue> {
  return { ...servicePathParams(params), opid: params.opid };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management OpenID Connect Provider service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const providers = await client.openIdConnectProviderListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../openidConnectProviders` — lists all OpenID Connect Providers. */
  async openIdConnectProviderListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    return this.request<OpenIdConnectProviderCollection>("GET", PROVIDERS_PATH, {
      pathParams: servicePathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../openidConnectProviders/{opid}` — deletes a specific provider. */
  async openIdConnectProviderDelete(
    params: OpenIdConnectParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", PROVIDER_PATH, {
      pathParams: providerPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../openidConnectProviders/{opid}` — gets a specific provider. */
  async openIdConnectProviderGet(
    params: OpenIdConnectParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderContract> {
    return this.request<OpenidConnectProviderContract>("GET", PROVIDER_PATH, {
      pathParams: providerPathParams(params),
      options,
    });
  }

  /** `HEAD .../openidConnectProviders/{opid}` — gets the entity ETag. */
  async openIdConnectProviderGetEntityTag(params: OpenIdConnectParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", PROVIDER_PATH, {
      pathParams: providerPathParams(params),
      options,
    });
  }

  /** `PATCH .../openidConnectProviders/{opid}` — updates a specific provider. */
  async openIdConnectProviderUpdate(
    params: OpenIdConnectParams,
    body: OpenidConnectProviderUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", PROVIDER_PATH, {
      pathParams: providerPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PUT .../openidConnectProviders/{opid}` — creates or updates a provider. */
  async openIdConnectProviderCreateOrUpdate(
    params: OpenIdConnectParams,
    body: OpenidConnectProviderContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderContract> {
    return this.request<OpenidConnectProviderContract>("PUT", PROVIDER_PATH, {
      pathParams: providerPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `POST .../openidConnectProviders/{opid}/listSecrets` — gets the client secret. */
  async openIdConnectProviderListSecrets(
    params: OpenIdConnectParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderSecretsContract> {
    return this.request<OpenidConnectProviderSecretsContract>("POST", PROVIDER_SECRETS_PATH, {
      pathParams: providerPathParams(params),
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
