/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-36`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_PATH = `${SERVICE_BASE}/{opid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_BASE, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "POST", path: `${PROVIDER_PATH}/listSecrets`, operationId: "OpenIdConnectProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by the OpenID Connect Provider operations. */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters addressing a single OpenID Connect Provider. */
export interface ProviderPathParams extends ServicePathParams {
  opid: string;
}

/** Body of an OpenID Connect Provider create/update call. */
export interface OpenIdConnectProviderContract {
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly metadataEndpoint?: string;
    readonly clientId?: string;
    readonly clientSecret?: string;
  };
}

/** Client secret payload returned by `listSecrets`. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
}

/** Paged collection of OpenID Connect Providers. */
export interface OpenIdConnectProviderCollection {
  readonly value?: readonly OpenIdConnectProviderContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Query options for the list operation. */
export interface ListParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the OpenAPI server. */
  baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API version query parameter (default `2023-03-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  signal?: AbortSignal;
  ifMatch?: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const providers = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` on the provider collection. */
  async listByService(
    params: ServicePathParams & ListParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    const path = fillPath(SERVICE_BASE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<OpenIdConnectProviderCollection>(
      "GET",
      path,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `HEAD` on a single provider: returns the current ETag. */
  async getEntityTag(params: ProviderPathParams, options: RequestOptions = {}): Promise<string> {
    const path = this.providerPath(params);
    const response = await this.send("HEAD", path, {}, undefined, options);
    return response.headers.get("ETag") ?? response.headers.get("etag") ?? "";
  }

  /** `GET` a single provider without secrets. */
  async get(
    params: ProviderPathParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>("GET", this.providerPath(params), {}, undefined, options);
  }

  /** `PUT` create or update a provider. */
  async createOrUpdate(
    params: ProviderPathParams,
    body: OpenIdConnectProviderContract,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>("PUT", this.providerPath(params), {}, body, options);
  }

  /** `PATCH` update a provider (requires `If-Match`). */
  async update(
    params: ProviderPathParams,
    body: OpenIdConnectProviderContract,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>("PATCH", this.providerPath(params), {}, body, options);
  }

  /** `DELETE` a provider (requires `If-Match`). */
  async delete(params: ProviderPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.providerPath(params), {}, undefined, options);
  }

  /** `POST` list the client secret of a provider. */
  async listSecrets(
    params: ProviderPathParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      `${this.providerPath(params)}/listSecrets`,
      {},
      undefined,
      options
    );
  }

  private providerPath(params: ProviderPathParams): string {
    return fillPath(PROVIDER_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      opid: params.opid,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok || response.status === 204) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
        );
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
