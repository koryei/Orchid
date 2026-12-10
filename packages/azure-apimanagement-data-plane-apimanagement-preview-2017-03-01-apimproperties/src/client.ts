/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * "Property" data-plane API (`Microsoft.ApiManagement` 2017-03-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH = "/properties";
const PROPERTY_PATH = `${COLLECTION_PATH}/{propId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "Property_List" },
  { method: "DELETE", path: PROPERTY_PATH, operationId: "Property_Delete" },
  { method: "GET", path: PROPERTY_PATH, operationId: "Property_Get" },
  { method: "PATCH", path: PROPERTY_PATH, operationId: "Property_Update" },
  { method: "PUT", path: PROPERTY_PATH, operationId: "Property_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Property entity base parameters set. */
export interface PropertyEntityBaseParameters {
  /** Optional tags that when provided can be used to filter the property list. */
  readonly tags?: readonly string[];
  /** Determines whether the value is a secret and should be encrypted or not. */
  readonly secret?: boolean;
}

/** Property details. */
export interface PropertyContract extends PropertyEntityBaseParameters {
  /** Identifier of the Property. */
  readonly id?: string;
  /** Unique name of Property. */
  readonly name?: string;
  /** Value of the property. Can contain policy expressions. */
  readonly value?: string;
}

/** Property update parameters. */
export interface PropertyUpdateParameters extends PropertyEntityBaseParameters {
  /** Unique name of Property. */
  readonly name?: string;
  /** Value of the property. Can contain policy expressions. */
  readonly value?: string;
}

/** Paged Property list representation. */
export interface PropertyCollection {
  /** Page values. */
  readonly value?: readonly PropertyContract[];
  /** Total number of entities. */
  readonly count?: number;
  /** Next page link if any. */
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
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, for example `https://myapimservice.management.azure-api.net`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2017-03-01`). */
  apiVersion?: string;
  /** Subscription key sent in the `Authorization` header. */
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

/** Parameters of the `Property_List` operation. */
export interface ListPropertiesParams {
  /** OData filter supported on `tags` and `name`. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the operations addressing a single property. */
export interface PropertyParams {
  /** Identifier of the property. */
  readonly propId: string;
}

/** Parameters of the `Property_Get` operation. */
export interface GetPropertyParams extends PropertyParams {
  /** Requests the current entity state version only when it matches. */
  readonly ifNoneMatch?: string;
}

/** Parameters of the `Property_Delete` operation. */
export interface DeletePropertyParams extends PropertyParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  readonly ifMatch: string;
}

/** Parameters of the `Property_Update` operation. */
export interface UpdatePropertyParams extends PropertyParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly body: PropertyUpdateParameters;
}

/** Parameters of the `Property_CreateOrUpdate` operation. */
export interface CreateOrUpdatePropertyParams extends PropertyParams {
  /** Create parameters. */
  readonly body: PropertyContract;
  /** Conditions on the entity state version. */
  readonly ifMatch?: string;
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

const DEFAULT_BASE_URL = "https://api-management.azure.local";
const DEFAULT_API_VERSION = "2017-03-01";
const PROPERTY_ID_PATTERN = /^[^*#&+:<>?]+$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function pathSegment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function propertyIdSegment(value: string): string {
  const encoded = pathSegment(value, "propId");
  if (value.length > 256 || !PROPERTY_ID_PATTERN.test(value)) {
    throw new Error(`Invalid propId: ${value}`);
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
 * Typed client for the Azure API Management Property API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl, accessToken: key });
 * const page = await client.listProperties({ top: 10 });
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

  /** Concrete collection path. */
  propertiesPath(): string {
    return COLLECTION_PATH;
  }

  /** Concrete single-property path for the given identifier. */
  propertyPath(params: PropertyParams): string {
    return `${COLLECTION_PATH}/${propertyIdSegment(params.propId)}`;
  }

  /** `GET /properties` — lists the property collection. */
  async listProperties(
    params: ListPropertiesParams = {},
    options: RequestOptions = {}
  ): Promise<PropertyCollection> {
    const result = await this.requestEndpoint<PropertyCollection>(
      "GET",
      this.propertiesPath(),
      undefined,
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
    return result.data;
  }

  /** `GET /properties/{propId}` — reads a single property. */
  async getProperty(params: GetPropertyParams, options: RequestOptions = {}): Promise<PropertyContract> {
    const result = await this.requestEndpoint<PropertyContract>(
      "GET",
      this.propertyPath(params),
      undefined,
      {},
      options,
      params.ifNoneMatch === undefined ? {} : { "If-None-Match": sanitizeHeaderValue(params.ifNoneMatch) }
    );
    return result.data;
  }

  /** `PUT /properties/{propId}` — creates or updates a property. */
  async createOrUpdateProperty(
    params: CreateOrUpdatePropertyParams,
    options: RequestOptions = {}
  ): Promise<PropertyContract> {
    const result = await this.requestEndpoint<PropertyContract>(
      "PUT",
      this.propertyPath(params),
      params.body,
      {},
      options,
      params.ifMatch === undefined ? {} : { "If-Match": sanitizeHeaderValue(params.ifMatch) }
    );
    return result.data;
  }

  /** `PATCH /properties/{propId}` — updates a property. */
  async updateProperty(params: UpdatePropertyParams, options: RequestOptions = {}): Promise<void> {
    await this.requestEndpoint<undefined>(
      "PATCH",
      this.propertyPath(params),
      params.body,
      {},
      options,
      { "If-Match": sanitizeHeaderValue(params.ifMatch) }
    );
  }

  /** `DELETE /properties/{propId}` — deletes a property. */
  async deleteProperty(params: DeletePropertyParams, options: RequestOptions = {}): Promise<void> {
    await this.requestEndpoint<undefined>(
      "DELETE",
      this.propertyPath(params),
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
          headers.set("Authorization", sanitizeHeaderValue(this.accessToken));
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
