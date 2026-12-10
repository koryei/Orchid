/**
 * Zero-dependency TypeScript SDK for the Azure API Management Properties API
 * (`apisguru-apis-azure.com-apimanagement-apimproperties-2018-06-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties",
    operationId: "Property_ListByService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}",
    operationId: "Property_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}",
    operationId: "Property_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}",
    operationId: "Property_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}",
    operationId: "Property_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties/{propId}",
    operationId: "Property_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
export interface PropertyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PropertyContractProperties;
}

/** Property update Parameters. */
export interface PropertyUpdateParameters {
  readonly properties?: Partial<PropertyContractProperties>;
}

/** Paged Property list representation. */
export interface PropertyList {
  readonly value?: readonly PropertyContract[];
  readonly nextLink?: string;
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
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Result of the entity-state (HEAD) operation. */
export interface EntityTagResult {
  /** Current entity state version from the `ETag` header. */
  readonly etag?: string;
}

/** Result of a read or write operation carrying the entity and its ETag. */
export interface PropertyResult {
  readonly property?: PropertyContract;
  readonly etag?: string;
}

/** Parameters shared by every operation of the Properties API. */
export interface ServiceParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.propertyListByService}. */
export interface ListPropertiesParams extends ServiceParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters accepted by {@link OrchidClient.propertyGet}. */
export interface GetPropertyParams extends ServiceParams {
  /** Identifier of the property. */
  propId: string;
}

/** Parameters accepted by {@link OrchidClient.propertyGetEntityTag}. */
export interface GetPropertyEntityTagParams extends ServiceParams {
  /** Identifier of the property. */
  propId: string;
}

/** Parameters accepted by {@link OrchidClient.propertyDelete}. */
export interface DeletePropertyParams extends ServiceParams {
  /** Identifier of the property. */
  propId: string;
  /** ETag of the entity; `*` for unconditional delete. */
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.propertyUpdate}. */
export interface UpdatePropertyParams extends ServiceParams {
  /** Identifier of the property. */
  propId: string;
  /** ETag of the entity; `*` for unconditional update. */
  ifMatch: string;
  /** Update parameters. */
  body: PropertyUpdateParameters;
}

/** Parameters accepted by {@link OrchidClient.propertyCreateOrUpdate}. */
export interface CreateOrUpdatePropertyParams extends ServiceParams {
  /** Identifier of the property. */
  propId: string;
  /** ETag of the entity; required when updating an existing entity. */
  ifMatch?: string;
  /** Create parameters. */
  body: PropertyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Raw response returned by the low-level `send` method. */
export interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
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
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties";
const PROPERTY_PATH = `${SERVICE_PATH}/{propId}`;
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

function parseBody(text: string, strict: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (strict) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function etagOf(headers: Headers): string | undefined {
  const etag = headers.get("ETag") ?? headers.get("etag");
  return etag === null ? undefined : etag;
}

/**
 * Typed client for the Azure API Management Properties API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.propertyListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../properties` (`Property_ListByService`) — lists a collection of
   * properties defined within a service instance.
   */
  async propertyListByService(
    params: ListPropertiesParams,
    options: RequestOptions = {}
  ): Promise<PropertyList> {
    const path = this.resolvePath(SERVICE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const response = await this.send("GET", path, {
      query: {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options,
    });
    return (response.body ?? {}) as PropertyList;
  }

  /**
   * `GET .../properties/{propId}` (`Property_Get`) — gets the details of the
   * property specified by its identifier.
   */
  async propertyGet(
    params: GetPropertyParams,
    options: RequestOptions = {}
  ): Promise<PropertyResult> {
    const response = await this.send("GET", this.propertyPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return { property: (response.body ?? {}) as PropertyContract, etag: etagOf(response.headers) };
  }

  /**
   * `HEAD .../properties/{propId}` (`Property_GetEntityTag`) — gets the entity
   * state (ETag) version of the property specified by its identifier.
   */
  async propertyGetEntityTag(
    params: GetPropertyEntityTagParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", this.propertyPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      expectBody: false,
    });
    return { etag: etagOf(response.headers) };
  }

  /**
   * `PUT .../properties/{propId}` (`Property_CreateOrUpdate`) — creates or
   * updates a property.
   */
  async propertyCreateOrUpdate(
    params: CreateOrUpdatePropertyParams,
    options: RequestOptions = {}
  ): Promise<PropertyResult> {
    const response = await this.send("PUT", this.propertyPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      body: params.body,
      options,
    });
    return { property: (response.body ?? {}) as PropertyContract, etag: etagOf(response.headers) };
  }

  /**
   * `PATCH .../properties/{propId}` (`Property_Update`) — updates the specific
   * property.
   */
  async propertyUpdate(params: UpdatePropertyParams, options: RequestOptions = {}): Promise<void> {
    await this.send("PATCH", this.propertyPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      options,
      expectBody: false,
    });
  }

  /**
   * `DELETE .../properties/{propId}` (`Property_Delete`) — deletes specific
   * property from the API Management service instance.
   */
  async propertyDelete(params: DeletePropertyParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", this.propertyPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      options,
      expectBody: false,
    });
  }

  private propertyPath(params: GetPropertyParams): string {
    return this.resolvePath(PROPERTY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      propId: params.propId,
    });
  }

  private async send(
    method: string,
    path: string,
    init: {
      query: Record<string, QueryValue>;
      headers?: Record<string, string>;
      body?: unknown;
      options: RequestOptions;
      expectBody?: boolean;
    }
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok && init.expectBody !== false);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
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
      } finally {
        clearTimeout(timer);
        init.options.signal?.removeEventListener("abort", forwardAbort);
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
