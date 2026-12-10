/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API
 * (`apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const COLLECTION = `${SERVICE}/openidConnectProviders`;
const ITEM = `${COLLECTION}/{opid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "DELETE", path: ITEM, operationId: "OpenIdConnectProvider_Delete" },
  { method: "GET", path: ITEM, operationId: "OpenIdConnectProvider_Get" },
  { method: "HEAD", path: ITEM, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "PATCH", path: ITEM, operationId: "OpenIdConnectProvider_Update" },
  { method: "PUT", path: ITEM, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OpenID Connect Providers Contract. */
export interface OpenIdConnectProviderContract {
  /** Client ID of developer console which is the client application. */
  readonly clientId?: string;
  /** Client Secret of developer console which is the client application. */
  readonly clientSecret?: string;
  /** User-friendly description of OpenID Connect Provider. */
  readonly description?: string;
  /** User-friendly OpenID Connect Provider name. */
  readonly displayName?: string;
  /** Metadata endpoint URI. */
  readonly metadataEndpoint?: string;
}

/** OpenId Connect Provider details as returned by the service. */
export interface OpenIdConnectProviderDetails {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type for API Management resource. */
  readonly type?: string;
  /** OpenID Connect Providers Contract. */
  readonly properties?: OpenIdConnectProviderContract;
}

/** Paged OpenIdProviders list representation. */
export interface OpenIdConnectProviderList {
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Page values. */
  readonly value?: readonly OpenIdConnectProviderDetails[];
}

/** Parameters supplied to the Update OpenID Connect Provider operation. */
export interface OpenIdConnectProviderUpdateParameters {
  /** Update parameters. */
  readonly properties?: OpenIdConnectProviderContract;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** OData filters accepted by the list operation. */
export interface ListQuery {
  /** OData filter over `name` and `displayName`. */
  readonly filter?: string;
  /** Number of records to return (minimum 1). */
  readonly top?: number;
  /** Number of records to skip (minimum 0). */
  readonly skip?: number;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters addressing a single OpenID Connect provider. */
export interface OpenIdConnectProviderParams extends ServiceParams {
  /** Identifier of the OpenID Connect Provider. */
  readonly opid: string;
}

/** Parameters of the `OpenIdConnectProvider_Delete` operation. */
export interface DeleteOpenIdConnectProviderParams extends OpenIdConnectProviderParams {
  /** The entity state (Etag) version of the provider, or `*` for unconditional deletion. */
  readonly ifMatch: string;
}

/** Parameters of the `OpenIdConnectProvider_Update` operation. */
export interface UpdateOpenIdConnectProviderParams extends OpenIdConnectProviderParams {
  /** The entity state (Etag) version of the provider, or `*` for unconditional update. */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly parameters: OpenIdConnectProviderUpdateParameters;
}

/** Parameters of the `OpenIdConnectProvider_CreateOrUpdate` operation. */
export interface CreateOrUpdateOpenIdConnectProviderParams extends OpenIdConnectProviderParams {
  /** ETag required when updating an existing entity, omitted when creating one. */
  readonly ifMatch?: string;
  /** Create parameters. */
  readonly parameters: OpenIdConnectProviderDetails;
}

/** Result of the `OpenIdConnectProvider_Get` operation, including the entity ETag. */
export interface OpenIdConnectProviderGetResult {
  readonly etag: string | null;
  readonly body: OpenIdConnectProviderDetails;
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const OPID_PATTERN = /^[^*#&+:<>?]+$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
}

function opidSegment(value: string): string {
  const encoded = segment(value, "opid");
  if (value.length > 256 || !OPID_PATTERN.test(value)) {
    throw new Error(`Invalid opid: ${value}`);
  }
  return encoded;
}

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

/**
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const providers = await client.listOpenIdConnectProviders({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Concrete path of the OpenID Connect provider collection for the given service. */
  openIdConnectProvidersPath(params: ServiceParams): string {
    return COLLECTION.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single OpenID Connect provider configuration. */
  openIdConnectProviderPath(params: OpenIdConnectProviderParams): string {
    return `${this.openIdConnectProvidersPath(params)}/${opidSegment(params.opid)}`;
  }

  /** `GET .../openidConnectProviders` */
  async listOpenIdConnectProviders(
    params: ServiceParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderList> {
    return this.request<OpenIdConnectProviderList>(
      "GET",
      this.openIdConnectProvidersPath(params),
      {
        "$filter": query.filter,
        "$top": query.top,
        "$skip": query.skip,
      },
      options
    );
  }

  /** `DELETE .../openidConnectProviders/{opid}` */
  async deleteOpenIdConnectProvider(
    params: DeleteOpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.openIdConnectProviderPath(params),
      {},
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../openidConnectProviders/{opid}` */
  async getOpenIdConnectProvider(
    params: OpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderGetResult> {
    const path = this.openIdConnectProviderPath(params);
    const response = await this.send(
      "GET",
      this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion }),
      undefined,
      options,
      {}
    );
    const parsed = parseBody(await response.text(), response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
    }
    return { etag: response.headers.get("ETag"), body: parsed as OpenIdConnectProviderDetails };
  }

  /** `HEAD .../openidConnectProviders/{opid}` */
  async getOpenIdConnectProviderEntityTag(
    params: OpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<string | null> {
    const path = this.openIdConnectProviderPath(params);
    const response = await this.send(
      "HEAD",
      this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion }),
      undefined,
      options,
      {}
    );
    if (!response.ok) {
      const parsed = parseBody(await response.text(), false);
      throw new ApiError(`HTTP ${response.status} for HEAD ${path}`, response.status, parsed);
    }
    return response.headers.get("ETag");
  }

  /** `PATCH .../openidConnectProviders/{opid}` */
  async updateOpenIdConnectProvider(
    params: UpdateOpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PATCH",
      this.openIdConnectProviderPath(params),
      {},
      options,
      params.parameters,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../openidConnectProviders/{opid}` */
  async createOrUpdateOpenIdConnectProvider(
    params: CreateOrUpdateOpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderDetails | undefined> {
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    return this.request<OpenIdConnectProviderDetails | undefined>(
      "PUT",
      this.openIdConnectProviderPath(params),
      {},
      options,
      params.parameters,
      extraHeaders
    );
  }

  private async send(
    method: string,
    url: URL,
    payload: string | undefined,
    options: RequestOptions,
    extraHeaders: Record<string, string>
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (this.accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      return await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response = await this.send(method, url, payload, options, extraHeaders);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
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
