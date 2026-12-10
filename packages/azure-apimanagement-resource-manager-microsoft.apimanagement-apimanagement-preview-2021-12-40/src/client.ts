/**
 * Zero-dependency TypeScript SDK for the Azure API Management Schema API
 * (`2021-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SCHEMA_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const SCHEMA_ITEM_PATH = `${SCHEMA_COLLECTION_PATH}/{schemaId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SCHEMA_COLLECTION_PATH, operationId: "GlobalSchema_ListByService" },
  { method: "HEAD", path: SCHEMA_ITEM_PATH, operationId: "GlobalSchema_GetEntityTag" },
  { method: "GET", path: SCHEMA_ITEM_PATH, operationId: "GlobalSchema_Get" },
  { method: "PUT", path: SCHEMA_ITEM_PATH, operationId: "GlobalSchema_CreateOrUpdate" },
  { method: "DELETE", path: SCHEMA_ITEM_PATH, operationId: "GlobalSchema_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supplies an OAuth2 bearer token, synchronously or asynchronously. */
export type TokenProvider = () => string | Promise<string>;

/** Parameters identifying an API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters identifying a single global schema entity. */
export interface SchemaScope extends ServiceScope {
  schemaId: string;
}

/** Optional OData query parameters for `GET .../schemas`. */
export interface ListSchemasParams extends ServiceScope {
  $filter?: string;
  $top?: number;
  $skip?: number;
  apiVersion?: string;
}

/** Parameters for `HEAD .../schemas/{schemaId}` and `GET .../schemas/{schemaId}`. */
export interface SchemaParams extends SchemaScope {
  apiVersion?: string;
}

/** Parameters for `PUT .../schemas/{schemaId}`. */
export interface CreateOrUpdateSchemaParams extends SchemaParams {
  ifMatch?: string;
}

/** Parameters for `DELETE .../schemas/{schemaId}` (If-Match is required). */
export interface DeleteSchemaParams extends SchemaParams {
  ifMatch: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly requestId: string | null;

  constructor(message: string, status: number, body: unknown, requestId: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

/** Decoded HTTP response returned by low-level calls. */
export interface ApiResponse<T> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Global schema document properties. */
export interface GlobalSchemaProperties {
  readonly schemaType?: "xml" | "json";
  readonly description?: string;
  readonly value?: unknown;
  readonly provisioningState?: string;
}

/** A global schema contract as returned by the API Management service. */
export interface GlobalSchemaContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GlobalSchemaProperties;
}

/** Paged collection of global schemas. */
export interface GlobalSchemaCollection {
  readonly value?: readonly GlobalSchemaContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value, defaults to `2021-12-01-preview`. */
  apiVersion?: string;
  /** Bearer token or provider used for the `Authorization` header. */
  token?: string | TokenProvider;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function retryAfterMs(response: Response): number {
  const header = response.headers.get("Retry-After");
  if (!header) {
    return 0;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 5_000);
  }
  const at = Date.parse(header);
  return Number.isNaN(at) ? 0 : Math.min(Math.max(at - Date.now(), 0), 5_000);
}

function trimTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

/**
 * Typed client for the Azure API Management Schema API.
 *
 * @example
 * const client = new OrchidClient({ token: () => getAzureToken() });
 * const schemas = await client.listSchemas({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = trimTrailingSlash(this.baseUrl);
    const baseUrl = new URL(base);
    const origin = baseUrl.origin;
    const basePath = trimTrailingSlash(baseUrl.pathname);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const segments = relative.split("/");
    const unsafe =
      relative.startsWith("//") ||
      relative.includes("\\") ||
      segments.some((segment) => segment === ".." || segment === ".");
    if (unsafe) {
      throw new Error("Invalid endpoint path (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || !url.pathname.startsWith(basePath)) {
      throw new Error("Endpoint escapes the configured base URL (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../schemas` — lists schemas registered with the service instance. */
  async listSchemas(
    params: ListSchemasParams,
    options: RequestOptions = {}
  ): Promise<GlobalSchemaCollection> {
    const response = await this.send<GlobalSchemaCollection>(
      "GET",
      fillPath(SCHEMA_COLLECTION_PATH, scopeValues(params)),
      {
        $filter: params.$filter,
        $top: params.$top,
        $skip: params.$skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      {},
      options
    );
    return response.data;
  }

  /** `HEAD .../schemas/{schemaId}` — returns the `ETag` of the schema entity. */
  async getSchemaEntityTag(params: SchemaParams, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send<undefined>(
      "HEAD",
      fillPath(SCHEMA_ITEM_PATH, scopeValues(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
    return response.headers.get("etag");
  }

  /** `GET .../schemas/{schemaId}` — returns one schema entity. */
  async getSchema(params: SchemaParams, options: RequestOptions = {}): Promise<GlobalSchemaContract> {
    const response = await this.send<GlobalSchemaContract>(
      "GET",
      fillPath(SCHEMA_ITEM_PATH, scopeValues(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
    return response.data;
  }

  /** `PUT .../schemas/{schemaId}` — creates or updates a schema entity. */
  async createOrUpdateSchema(
    params: CreateOrUpdateSchemaParams,
    body: GlobalSchemaContract,
    options: RequestOptions = {}
  ): Promise<GlobalSchemaContract | undefined> {
    const response = await this.send<GlobalSchemaContract | undefined>(
      "PUT",
      fillPath(SCHEMA_ITEM_PATH, scopeValues(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {},
      options
    );
    return response.data;
  }

  /** `DELETE .../schemas/{schemaId}` — deletes one schema entity. */
  async deleteSchema(params: DeleteSchemaParams, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      fillPath(SCHEMA_ITEM_PATH, scopeValues(params)),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      { "If-Match": params.ifMatch },
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token === undefined) {
      return undefined;
    }
    if (typeof this.token === "string") {
      return this.token;
    }
    return this.token();
  }

  private async send<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>>,
    options: RequestOptions
  ): Promise<ApiResponse<T>> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = retryAfterMs(response);
          await sleep(delay > 0 ? delay : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          response.headers.get("x-ms-request-id")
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

function scopeValues(scope: ServiceScope & { schemaId?: string }): Record<string, string> {
  const values: Record<string, string> = {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
  if (scope.schemaId !== undefined) {
    values.schemaId = scope.schemaId;
  }
  return values;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
