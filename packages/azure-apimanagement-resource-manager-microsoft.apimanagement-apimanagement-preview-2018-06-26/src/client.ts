/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-26`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: PROVIDERS_PATH,
    operationId: "OpenIdConnectProvider_ListByService",
  },
  {
    method: "DELETE",
    path: PROVIDER_PATH,
    operationId: "OpenIdConnectProvider_Delete",
  },
  {
    method: "GET",
    path: PROVIDER_PATH,
    operationId: "OpenIdConnectProvider_Get",
  },
  {
    method: "HEAD",
    path: PROVIDER_PATH,
    operationId: "OpenIdConnectProvider_GetEntityTag",
  },
  {
    method: "PATCH",
    path: PROVIDER_PATH,
    operationId: "OpenIdConnectProvider_Update",
  },
  {
    method: "PUT",
    path: PROVIDER_PATH,
    operationId: "OpenIdConnectProvider_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OpenID Connect Provider contract properties. */
export interface OpenidConnectProviderContractProperties {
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

/** OpenID Connect Provider details. */
export interface OpenidConnectProviderContract {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type for API Management resource. */
  readonly type?: string;
  readonly properties?: OpenidConnectProviderContractProperties;
}

/** Paged OpenID Connect Provider list representation. */
export interface OpenidConnectProviderCollection {
  /** Page values. */
  readonly value?: readonly OpenidConnectProviderContract[];
  /** Next page link if any. */
  readonly nextLink?: string;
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
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Shared path parameters of every OpenID Connect Provider operation. */
export interface ServiceScopeParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.openIdConnectProviderListByService}. */
export interface ListByServiceParams extends ServiceScopeParams {
  /** OData filter, e.g. `name eq 'templateOpenIdConnect2'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters identifying a single OpenID Connect Provider. */
export interface ProviderParams extends ServiceScopeParams {
  /** Identifier of the OpenID Connect Provider. */
  opid: string;
}

/** Parameters accepted by ETag guarded operations. */
export interface ConditionalProviderParams extends ProviderParams {
  /** ETag of the entity, or `*` for an unconditional operation. */
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.openIdConnectProviderCreateOrUpdate}. */
export interface CreateOrUpdateParams extends ProviderParams {
  /** ETag of the entity, required only when updating an existing entity. */
  ifMatch?: string;
  /** Create parameters. */
  body: OpenidConnectProviderContract;
}

/** Parameters accepted by {@link OrchidClient.openIdConnectProviderUpdate}. */
export interface UpdateParams extends ConditionalProviderParams {
  /** Update parameters. */
  body: OpenidConnectProviderContract;
}

/** Entity state returned by the HEAD operation. */
export interface EntityTagResult {
  /** Current entity state version, or `null` when the header is absent. */
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  return JSON.parse(text);
}

/**
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.openIdConnectProviderListByService({
 *   resourceGroupName: "rg1",
 *   serviceName: "apimService1",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../openidConnectProviders` (`OpenIdConnectProvider_ListByService`)
   * — lists all the OpenID Connect Providers of the service.
   */
  async openIdConnectProviderListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderCollection> {
    const path = this.providersPath(params);
    const raw = await this.send(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
    return this.decode<OpenidConnectProviderCollection>(raw, "GET", path);
  }

  /**
   * `GET .../openidConnectProviders/{opid}` (`OpenIdConnectProvider_Get`)
   * — gets a specific OpenID Connect Provider.
   */
  async openIdConnectProviderGet(
    params: ProviderParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderContract> {
    const path = this.providerPath(params);
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<OpenidConnectProviderContract>(raw, "GET", path);
  }

  /**
   * `HEAD .../openidConnectProviders/{opid}` (`OpenIdConnectProvider_GetEntityTag`)
   * — gets the entity state (ETag) version of the provider.
   */
  async openIdConnectProviderGetEntityTag(
    params: ProviderParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const path = this.providerPath(params);
    const raw = await this.send(
      "HEAD",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return { etag: raw.headers.get("ETag") };
  }

  /**
   * `DELETE .../openidConnectProviders/{opid}` (`OpenIdConnectProvider_Delete`)
   * — deletes a specific OpenID Connect Provider.
   */
  async openIdConnectProviderDelete(
    params: ConditionalProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.providerPath(params);
    await this.send(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { headers: { "If-Match": params.ifMatch } },
      options
    );
  }

  /**
   * `PATCH .../openidConnectProviders/{opid}` (`OpenIdConnectProvider_Update`)
   * — updates a specific OpenID Connect Provider.
   */
  async openIdConnectProviderUpdate(
    params: UpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.providerPath(params);
    await this.send(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body: params.body, headers: { "If-Match": params.ifMatch } },
      options
    );
  }

  /**
   * `PUT .../openidConnectProviders/{opid}` (`OpenIdConnectProvider_CreateOrUpdate`)
   * — creates or updates the OpenID Connect Provider.
   */
  async openIdConnectProviderCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderContract> {
    const path = this.providerPath(params);
    const raw = await this.send(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      {
        body: params.body,
        headers: params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      },
      options
    );
    return this.decode<OpenidConnectProviderContract>(raw, "PUT", path);
  }

  private providersPath(params: ServiceScopeParams): string {
    return this.resolvePath(PROVIDERS_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
  }

  private providerPath(params: ProviderParams): string {
    return this.resolvePath(PROVIDER_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      opid: params.opid,
    });
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(
        `HTTP ${raw.status} for ${method} ${path}`,
        raw.status,
        this.errorBody(raw.text)
      );
    }
    try {
      return parseJson(raw.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private errorBody(text: string): unknown {
    try {
      return parseJson(text);
    } catch {
      return text;
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: { body?: unknown; headers?: Record<string, string> } | undefined,
    options: RequestOptions
  ): Promise<RawResponse> {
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
        for (const [key, value] of Object.entries(payload?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
        };

        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          this.errorBody(text)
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
