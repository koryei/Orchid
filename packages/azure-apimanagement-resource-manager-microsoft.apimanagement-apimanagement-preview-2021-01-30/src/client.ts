/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider resource-manager API
 * (`2021-01-30-preview`, api-version `2021-01-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders",
    operationId: "OpenIdConnectProvider_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    operationId: "OpenIdConnectProvider_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    operationId: "OpenIdConnectProvider_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    operationId: "OpenIdConnectProvider_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    operationId: "OpenIdConnectProvider_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    operationId: "OpenIdConnectProvider_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets",
    operationId: "OpenIdConnectProvider_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource identifier shared by every operation of this API. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Resource identifier plus the OpenID Connect provider id. */
export interface OpenIdConnectProviderParams extends ResourceParams {
  opid: string;
}

/** Properties of an OpenID Connect provider contract. */
export interface OpenIdConnectProviderContractProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly metadataEndpoint?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Response shape of `OpenIdConnectProvider_Get` / `CreateOrUpdate` / `Update`. */
export interface OpenIdConnectProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: OpenIdConnectProviderContractProperties;
}

/** Paged collection returned by `OpenIdConnectProvider_ListByService`. */
export interface OpenIdConnectProviderCollection {
  readonly value?: readonly OpenIdConnectProviderContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Client secret payload returned by `OpenIdConnectProvider_ListSecrets`. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
}

/** Request body for `OpenIdConnectProvider_CreateOrUpdate`. */
export interface OpenIdConnectProviderCreateParams {
  properties?: OpenIdConnectProviderContractProperties;
}

/** Request body for `OpenIdConnectProvider_Update`. */
export interface OpenIdConnectProviderUpdateParams {
  properties?: OpenIdConnectProviderContractProperties;
}

/** Query options for the paged list operation. */
export interface ListByServiceParams extends ResourceParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the ARM endpoint of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value (default `2021-01-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
  accessToken?: string;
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
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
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

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function ifMatchHeader(ifMatch: string | undefined): Record<string, string> {
  return ifMatch === undefined || ifMatch.length === 0 ? {} : { "If-Match": ifMatch };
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
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Collection path for the service, with every path segment encoded. */
  private collectionPath(params: ResourceParams): string {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    const resourceGroupName = encodeSegment(params.resourceGroupName, "resourceGroupName");
    const serviceName = encodeSegment(params.serviceName, "serviceName");
    return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.ApiManagement/service/${serviceName}/openidConnectProviders`;
  }

  /** Entity path for one OpenID Connect provider. */
  private entityPath(params: OpenIdConnectProviderParams): string {
    const opid = encodeSegment(params.opid, "opid");
    return `${this.collectionPath(params)}/${opid}`;
  }

  /** `GET` list — `OpenIdConnectProvider_ListByService`. */
  async listByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    return this.request<OpenIdConnectProviderCollection>(
      "GET",
      this.collectionPath(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `HEAD` — `OpenIdConnectProvider_GetEntityTag` (returns the ETag header). */
  async getEntityTag(params: OpenIdConnectProviderParams, options: RequestOptions = {}): Promise<string> {
    const response = await this.requestRaw(
      "HEAD",
      this.entityPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return response.headers.get("ETag") ?? "";
  }

  /** `GET` one provider — `OpenIdConnectProvider_Get`. */
  async get(
    params: OpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>(
      "GET",
      this.entityPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` create or update — `OpenIdConnectProvider_CreateOrUpdate`. */
  async createOrUpdate(
    params: OpenIdConnectProviderParams,
    body: OpenIdConnectProviderCreateParams,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>(
      "PUT",
      this.entityPath(params),
      { "api-version": this.apiVersion },
      body,
      { ...options, headers: { ...ifMatchHeader(ifMatch), ...options.headers } }
    );
  }

  /** `PATCH` update — `OpenIdConnectProvider_Update` requires `If-Match`. */
  async update(
    params: OpenIdConnectProviderParams,
    body: OpenIdConnectProviderUpdateParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    if (ifMatch.length === 0) {
      throw new Error("If-Match entity tag is required for OpenIdConnectProvider_Update");
    }
    return this.request<OpenIdConnectProviderContract>(
      "PATCH",
      this.entityPath(params),
      { "api-version": this.apiVersion },
      body,
      { ...options, headers: { "If-Match": ifMatch, ...options.headers } }
    );
  }

  /** `DELETE` — `OpenIdConnectProvider_Delete` requires `If-Match`. */
  async delete(params: OpenIdConnectProviderParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    if (ifMatch.length === 0) {
      throw new Error("If-Match entity tag is required for OpenIdConnectProvider_Delete");
    }
    await this.requestRaw(
      "DELETE",
      this.entityPath(params),
      { "api-version": this.apiVersion },
      undefined,
      { ...options, headers: { "If-Match": ifMatch, ...options.headers } }
    );
  }

  /** `POST` list secrets — `OpenIdConnectProvider_ListSecrets`. */
  async listSecrets(
    params: OpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      `${this.entityPath(params)}/listSecrets`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
