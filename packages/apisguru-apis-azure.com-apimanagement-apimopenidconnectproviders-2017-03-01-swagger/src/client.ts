/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * "OpenID Connect Providers" API (`Microsoft.ApiManagement` 2017-03-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const COLLECTION_PATH = `${SERVICE_PATH}/openidConnectProviders`;
const PROVIDER_PATH = `${COLLECTION_PATH}/{opid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource definition shared by Azure Resource Manager entities. */
export interface ResourceDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** OpenID Connect Provider details properties. */
export interface OpenidConnectProviderContractProperties {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly metadataEndpoint?: string;
}

/** OpenId Connect Provider details. */
export interface OpenidConnectProviderContract extends ResourceDefinition {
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

/** Parameters supplied to the Update OpenID Connect Provider operation. */
export interface OpenidConnectProviderUpdateContract extends ResourceDefinition {
  readonly properties?: OpenidConnectProviderUpdateContractProperties;
}

/** Paged OpenIdProviders list representation. */
export interface OpenIdConnectProviderCollection {
  readonly nextLink?: string;
  readonly value?: readonly OpenidConnectProviderContract[];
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2017-03-01`). */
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

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters of the operations addressing a single OpenID Connect Provider. */
export interface OpenIdConnectProviderParams extends ServiceParams {
  /** Identifier of the OpenID Connect Provider. */
  readonly opid: string;
}

/** Parameters of the `OpenIdConnectProvider_ListByService` operation. */
export interface ListOpenIdConnectProvidersParams extends ServiceParams {
  /** OData filter supported on `id` and `name`. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `OpenIdConnectProvider_Delete` operation. */
export interface DeleteOpenIdConnectProviderParams extends OpenIdConnectProviderParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  readonly ifMatch: string;
}

/** Parameters of the `OpenIdConnectProvider_Update` operation. */
export interface UpdateOpenIdConnectProviderParams extends OpenIdConnectProviderParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly body: OpenidConnectProviderUpdateContract;
}

/** Parameters of the `OpenIdConnectProvider_CreateOrUpdate` operation. */
export interface CreateOrUpdateOpenIdConnectProviderParams extends OpenIdConnectProviderParams {
  /** Create parameters. */
  readonly body: OpenidConnectProviderContract;
}

/** Entity tag returned by the `HEAD` operation. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Raw HTTP envelope returned by {@link OrchidClient.requestEndpoint}. */
export interface HttpResult<T> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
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
const DEFAULT_API_VERSION = "2017-03-01";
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
 * Typed client for the Azure API Management OpenID Connect Providers API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listOpenIdConnectProviders({ subscriptionId, resourceGroupName, serviceName });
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

  /** Concrete collection path for the given service instance. */
  openIdConnectProvidersPath(params: ServiceParams): string {
    return COLLECTION_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete single-provider path for the given service instance and provider. */
  openIdConnectProviderPath(params: OpenIdConnectProviderParams): string {
    return `${this.openIdConnectProvidersPath(params)}/${opidSegment(params.opid)}`;
  }

  /** `GET` the OpenID Connect Provider collection. */
  async listOpenIdConnectProviders(
    params: ListOpenIdConnectProvidersParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    const result = await this.requestEndpoint<OpenIdConnectProviderCollection>(
      "GET",
      this.openIdConnectProvidersPath(params),
      undefined,
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
    return result.data;
  }

  /** `GET` a single OpenID Connect Provider. */
  async getOpenIdConnectProvider(
    params: OpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderContract> {
    const result = await this.requestEndpoint<OpenidConnectProviderContract>(
      "GET",
      this.openIdConnectProviderPath(params),
      undefined,
      {},
      options
    );
    return result.data;
  }

  /** `HEAD` a single OpenID Connect Provider, returning its `ETag`. */
  async getOpenIdConnectProviderEntityTag(
    params: OpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const result = await this.requestEndpoint<undefined>(
      "HEAD",
      this.openIdConnectProviderPath(params),
      undefined,
      {},
      options
    );
    return { etag: result.headers.get("ETag") };
  }

  /** `PUT` an OpenID Connect Provider (create or update). */
  async createOrUpdateOpenIdConnectProvider(
    params: CreateOrUpdateOpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<OpenidConnectProviderContract> {
    const result = await this.requestEndpoint<OpenidConnectProviderContract>(
      "PUT",
      this.openIdConnectProviderPath(params),
      params.body,
      {},
      options
    );
    return result.data;
  }

  /** `PATCH` an OpenID Connect Provider. */
  async updateOpenIdConnectProvider(
    params: UpdateOpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestEndpoint<undefined>(
      "PATCH",
      this.openIdConnectProviderPath(params),
      params.body,
      {},
      options,
      { "If-Match": sanitizeHeaderValue(params.ifMatch) }
    );
  }

  /** `DELETE` an OpenID Connect Provider. */
  async deleteOpenIdConnectProvider(
    params: DeleteOpenIdConnectProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestEndpoint<undefined>(
      "DELETE",
      this.openIdConnectProviderPath(params),
      undefined,
      {},
      options,
      { "If-Match": sanitizeHeaderValue(params.ifMatch) }
    );
  }

  /** Execute any known endpoint and return its raw HTTP envelope. */
  async requestEndpoint<T>(
    method: string,
    path: string,
    body?: unknown,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {},
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResult<T>> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          const parsed = parseBody(text, true);
          return { status: response.status, headers: response.headers, data: parsed as T };
        }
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
