/**
 * Zero-dependency TypeScript SDK for the Azure API Management Property API
 * (`apisguru-apis-azure.com-apimanagement-apimproperties-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROPERTIES = `${SERVICE}/properties`;
const PROPERTY = `${PROPERTIES}/{propId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROPERTIES, operationId: "Property_ListByService" },
  { method: "DELETE", path: PROPERTY, operationId: "Property_Delete" },
  { method: "GET", path: PROPERTY, operationId: "Property_Get" },
  { method: "HEAD", path: PROPERTY, operationId: "Property_GetEntityTag" },
  { method: "PATCH", path: PROPERTY, operationId: "Property_Update" },
  { method: "PUT", path: PROPERTY, operationId: "Property_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every API Management resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Property Entity Base Parameters set. */
export interface PropertyEntityBaseParameters {
  /** Determines whether the value is a secret and should be encrypted or not. */
  readonly secret?: boolean;
  /** Optional tags that when provided can be used to filter the property list. */
  readonly tags?: readonly string[];
}

/** Property Contract properties. */
export interface PropertyContractProperties extends PropertyEntityBaseParameters {
  /** Unique name of Property. */
  readonly displayName: string;
  /** Value of the property. Can contain policy expressions. */
  readonly value: string;
}

/** Property details. */
export interface PropertyContract extends Resource {
  readonly properties?: PropertyContractProperties;
}

/** Paged Property list representation. */
export interface PropertyCollection {
  readonly value?: readonly PropertyContract[];
  readonly nextLink?: string;
}

/** Property update parameters. */
export interface PropertyUpdateParameters {
  readonly properties?: Partial<PropertyContractProperties>;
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

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Result of a HEAD request: the entity tag of the resource. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Result of a request that returns no body. */
export interface EmptyResult {
  readonly status: number;
  readonly etag: string | null;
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

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single Property entity. */
export interface PropertyParams extends ServiceParams {
  /** Identifier of the property. */
  readonly propId: string;
}

/** Parameters of the `Property_ListByService` operation. */
export interface ListPropertiesParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `Property_Delete` operation. */
export interface DeletePropertyParams extends PropertyParams {
  /** ETag of the entity, or `*` for an unconditional delete. */
  readonly ifMatch: string;
}

/** Parameters of the `Property_Update` operation. */
export interface UpdatePropertyParams extends DeletePropertyParams {
  /** Update parameters. */
  readonly body: PropertyUpdateParameters;
}

/** Parameters of the `Property_CreateOrUpdate` operation. */
export interface CreateOrUpdatePropertyParams extends PropertyParams {
  /** Create parameters. */
  readonly body: PropertyContract;
  /** ETag of the entity, required only when updating an existing entity. */
  readonly ifMatch?: string;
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
const PROPERTY_ID_PATTERN = /^[^*#&+:<>?]+$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function propertySegment(value: string): string {
  if (value.length > 256 || !PROPERTY_ID_PATTERN.test(value)) {
    throw new Error(`Invalid propId: ${value}`);
  }
  return segment(value, "propId");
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
 * Typed client for the Azure API Management Property API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const properties = await client.listProperties({ subscriptionId, resourceGroupName, serviceName });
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

  /** Concrete path of the properties collection for the given service. */
  propertiesPath(params: ServiceParams): string {
    return PROPERTIES.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single property entity for the given service. */
  propertyPath(params: PropertyParams): string {
    return `${this.propertiesPath(params)}/${propertySegment(params.propId)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties` */
  async listProperties(
    params: ListPropertiesParams,
    options: RequestOptions = {}
  ): Promise<PropertyCollection> {
    return this.request<PropertyCollection>(
      "GET",
      this.propertiesPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}` */
  async deleteProperty(params: DeletePropertyParams, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.requestEmpty("DELETE", this.propertyPath(params), {}, options, undefined, params.ifMatch);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}` */
  async getProperty(params: PropertyParams, options: RequestOptions = {}): Promise<PropertyContract> {
    return this.request<PropertyContract>("GET", this.propertyPath(params), {}, options);
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}` */
  async getPropertyEntityTag(
    params: PropertyParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.requestEmpty("HEAD", this.propertyPath(params), {}, options);
    return { etag: response.etag };
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}` */
  async updateProperty(params: UpdatePropertyParams, options: RequestOptions = {}): Promise<EmptyResult> {
    return this.requestEmpty(
      "PATCH",
      this.propertyPath(params),
      {},
      options,
      params.body,
      params.ifMatch
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}` */
  async createOrUpdateProperty(
    params: CreateOrUpdatePropertyParams,
    options: RequestOptions = {}
  ): Promise<PropertyContract> {
    return this.request<PropertyContract>(
      "PUT",
      this.propertyPath(params),
      {},
      options,
      params.body,
      params.ifMatch
    );
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<Response> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body, ifMatch);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestEmpty(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<EmptyResult> {
    const response = await this.send(method, path, query, options, body, ifMatch);
    await response.text();
    return { status: response.status, etag: response.headers.get("ETag") };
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
