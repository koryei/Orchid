/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-41`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_ITEM_PATH = `${PROVIDER_PATH}/{opid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: PROVIDER_ITEM_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_ITEM_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: PROVIDER_ITEM_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_ITEM_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: PROVIDER_ITEM_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "POST", path: `${PROVIDER_ITEM_PATH}/listSecrets`, operationId: "OpenIdConnectProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation of this API. */
export interface ResourcePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters addressing a single OpenID Connect Provider. */
export interface ProviderPathParams extends ResourcePathParams {
  opid: string;
}

/** An OpenID Connect Provider resource as returned by the service. */
export interface OpenIdConnectProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly metadataEndpoint?: string;
    readonly clientId?: string;
    readonly clientSecret?: string;
  };
}

/** Update payload for `PATCH`. */
export interface OpenIdConnectProviderUpdateContract {
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly metadataEndpoint?: string;
    readonly clientId?: string;
    readonly clientSecret?: string;
  };
}

/** Paged collection returned by the list operation. */
export interface OpenIdConnectProviderCollection {
  readonly value?: readonly OpenIdConnectProviderContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Client secret payload returned by `listSecrets`. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
}

/** Query parameters accepted by the list operation. */
export interface ListParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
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
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

function encodePathValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("..") || /[\r\n]/.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Expand `{name}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathValue(name, value);
  });
}

/**
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const providers = await client.listByService({ resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private resolveSubscription(params: ResourcePathParams): string {
    const subscriptionId = params.subscriptionId || this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return subscriptionId;
  }

  private pathParams(params: ProviderPathParams): Record<string, string> {
    return {
      subscriptionId: this.resolveSubscription(params),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      opid: params.opid,
    };
  }

  /** `GET` providers collection (OpenIdConnectProvider_ListByService). */
  async listByService(
    params: ResourcePathParams & ListParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    const path = expandPath(PROVIDER_PATH, {
      subscriptionId: this.resolveSubscription(params),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const query: Record<string, QueryValue> = {
      $filter: params.$filter,
      $top: params.$top,
      $skip: params.$skip,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    const result = await this.request<OpenIdConnectProviderCollection>(
      "GET",
      path,
      query,
      undefined,
      options
    );
    return result ?? {};
  }

  /** `HEAD` provider entity tag (OpenIdConnectProvider_GetEntityTag). */
  async getEntityTag(params: ProviderPathParams, options: RequestOptions = {}): Promise<string | null> {
    const path = expandPath(PROVIDER_ITEM_PATH, this.pathParams(params));
    const response = await this.execute(
      "HEAD",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return response.headers.get("ETag");
  }

  /** `GET` a single provider (OpenIdConnectProvider_Get). */
  async get(
    params: ProviderPathParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const path = expandPath(PROVIDER_ITEM_PATH, this.pathParams(params));
    const result = await this.request<OpenIdConnectProviderContract>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return result ?? {};
  }

  /** `PUT` create or update a provider (OpenIdConnectProvider_CreateOrUpdate). */
  async createOrUpdate(
    params: ProviderPathParams & { ifMatch?: string; body: OpenIdConnectProviderContract },
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const path = expandPath(PROVIDER_ITEM_PATH, this.pathParams(params));
    const result = await this.request<OpenIdConnectProviderContract>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      { body: params.body, ifMatch: params.ifMatch },
      options
    );
    return result ?? {};
  }

  /** `PATCH` update a provider (OpenIdConnectProvider_Update). */
  async update(
    params: ProviderPathParams & { ifMatch: string; body: OpenIdConnectProviderUpdateContract },
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    if (!params.ifMatch) {
      throw new Error("Missing required header: If-Match");
    }
    const path = expandPath(PROVIDER_ITEM_PATH, this.pathParams(params));
    const result = await this.request<OpenIdConnectProviderContract>(
      "PATCH",
      path,
      { "api-version": this.apiVersion },
      { body: params.body, ifMatch: params.ifMatch },
      options
    );
    return result ?? {};
  }

  /** `DELETE` a provider (OpenIdConnectProvider_Delete). */
  async remove(
    params: ProviderPathParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    if (!params.ifMatch) {
      throw new Error("Missing required header: If-Match");
    }
    const path = expandPath(PROVIDER_ITEM_PATH, this.pathParams(params));
    await this.execute(
      "DELETE",
      path,
      { "api-version": this.apiVersion },
      { ifMatch: params.ifMatch },
      options
    );
  }

  /** `POST` provider client secret (OpenIdConnectProvider_ListSecrets). */
  async listSecrets(
    params: ProviderPathParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    const path = expandPath(`${PROVIDER_ITEM_PATH}/listSecrets`, this.pathParams(params));
    const result = await this.request<ClientSecretContract>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return result ?? {};
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extra: { body?: unknown; ifMatch?: string } | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.execute(method, path, query, extra, options);
    const text = await response.text();
    return parseBody(text, response.ok) as T;
  }

  private async execute(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extra: { body?: unknown; ifMatch?: string } | undefined,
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (extra?.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(extra.ifMatch));
        }
        let body: string | undefined;
        if (extra?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(extra.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
