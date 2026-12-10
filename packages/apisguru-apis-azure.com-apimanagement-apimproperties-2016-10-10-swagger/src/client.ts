/**
 * Zero-dependency TypeScript SDK for the Azure API Management Properties API
 * (`apisguru-apis-azure.com-apimanagement-apimproperties-2016-10-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROPERTIES_PATH = `${SERVICE_PATH}/properties`;
const PROPERTY_PATH = `${PROPERTIES_PATH}/{propId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROPERTIES_PATH, operationId: "Properties_ListByService" },
  { method: "DELETE", path: PROPERTY_PATH, operationId: "Property_Delete" },
  { method: "GET", path: PROPERTY_PATH, operationId: "Property_Get" },
  { method: "PATCH", path: PROPERTY_PATH, operationId: "Property_Update" },
  { method: "PUT", path: PROPERTY_PATH, operationId: "Property_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Property details. */
export interface PropertyContract {
  /** Uniquely identifies the property within the current service instance. */
  readonly id?: string;
  /** Unique name of Property. */
  readonly name?: string;
  /** Whether the value is a secret and should be encrypted. */
  readonly secret?: boolean;
  /** Optional tags used to filter the property list. */
  readonly tags?: readonly string[];
  /** Value of the property. Can contain policy expressions. */
  readonly value?: string;
}

/** Paged Property list representation. */
export interface PropertyCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Page values. */
  readonly value?: readonly PropertyContract[];
}

/** Parameters supplied to the Create Property operation. */
export interface PropertyCreateParameters {
  name: string;
  value: string;
  secret?: boolean;
  tags?: readonly string[];
}

/** Parameters supplied to the Update Property operation. */
export interface PropertyUpdateParameters {
  name?: string;
  value?: string;
  secret?: boolean;
  tags?: readonly string[];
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

/** Parameters accepted by {@link OrchidClient.propertiesListByService}. */
export interface ListByServiceParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** OData filter, e.g. `name eq 'prop1'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.propertyGet}. */
export interface PropertyGetParams {
  resourceGroupName: string;
  serviceName: string;
  /** Identifier of the property. */
  propId: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.propertyCreateOrUpdate}. */
export interface PropertyCreateOrUpdateParams extends PropertyGetParams {
  /** Create or update parameters. */
  body: PropertyCreateParameters;
}

/** Parameters accepted by {@link OrchidClient.propertyUpdate}. */
export interface PropertyUpdateParams extends PropertyGetParams {
  /** The entity state (Etag) version of the property to update. */
  ifMatch: string;
  /** Update parameters. */
  body: PropertyUpdateParameters;
}

/** Parameters accepted by {@link OrchidClient.propertyDelete}. */
export interface PropertyDeleteParams extends PropertyGetParams {
  /** The entity state (Etag) version of the property to delete. */
  ifMatch: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2016-10-10`). */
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

interface SendPayload {
  body?: unknown;
  headers?: Record<string, string>;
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
  if (value.includes("/") || value.includes("\\") || /(^|\/)\.\.?(\/|$)/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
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
 * Typed client for the Azure API Management Properties API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.propertiesListByService({ resourceGroupName: "rg1", serviceName: "apim" });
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
   * `GET .../properties` (`Properties_ListByService`) — lists a collection of
   * properties defined within a service instance.
   */
  async propertiesListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<PropertyCollection> {
    const path = this.resolvePath(PROPERTIES_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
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
    return this.decode<PropertyCollection>(raw, "GET", path);
  }

  /** `GET .../properties/{propId}` (`Property_Get`) — gets the details of a property. */
  async propertyGet(
    params: PropertyGetParams,
    options: RequestOptions = {}
  ): Promise<PropertyContract> {
    const path = this.propertyPath(params);
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<PropertyContract>(raw, "GET", path);
  }

  /**
   * `PUT .../properties/{propId}` (`Property_CreateOrUpdate`) — creates or
   * updates a property. Resolves `true` when created (201), `false` when the
   * existing property was updated (204).
   */
  async propertyCreateOrUpdate(
    params: PropertyCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<boolean> {
    const path = this.propertyPath(params);
    const raw = await this.send(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body: params.body },
      options
    );
    this.assertStatus(raw, [200, 201, 204], "PUT", path);
    return raw.status === 201;
  }

  /**
   * `PATCH .../properties/{propId}` (`Property_Update`) — updates the specific
   * property, honouring the `If-Match` etag precondition.
   */
  async propertyUpdate(
    params: PropertyUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.propertyPath(params);
    const raw = await this.send(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body: params.body, headers: { "If-Match": params.ifMatch } },
      options
    );
    this.assertStatus(raw, [200, 202, 204], "PATCH", path);
  }

  /**
   * `DELETE .../properties/{propId}` (`Property_Delete`) — deletes the specific
   * property, honouring the `If-Match` etag precondition.
   */
  async propertyDelete(
    params: PropertyDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.propertyPath(params);
    const raw = await this.send(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { headers: { "If-Match": params.ifMatch } },
      options
    );
    this.assertStatus(raw, [200, 202, 204], "DELETE", path);
  }

  private propertyPath(params: PropertyGetParams): string {
    return this.resolvePath(PROPERTY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      propId: params.propId,
    });
  }

  private assertStatus(raw: RawResponse, allowed: readonly number[], method: string, path: string): void {
    if (!allowed.includes(raw.status)) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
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

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: SendPayload | undefined,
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
