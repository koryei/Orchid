/**
 * Zero-dependency TypeScript SDK for the Azure API Management Schema API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-47`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SCHEMAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SCHEMAS_PATH, operationId: "GlobalSchema_ListByService" },
  { method: "HEAD", path: SCHEMA_PATH, operationId: "GlobalSchema_GetEntityTag" },
  { method: "GET", path: SCHEMA_PATH, operationId: "GlobalSchema_Get" },
  { method: "PUT", path: SCHEMA_PATH, operationId: "GlobalSchema_CreateOrUpdate" },
  { method: "DELETE", path: SCHEMA_PATH, operationId: "GlobalSchema_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Global schema contract payload. */
export interface GlobalSchemaContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged collection of schemas. */
export interface GlobalSchemaCollection {
  readonly value?: readonly GlobalSchemaContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API version query parameter (default `2023-05-01-preview`). */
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

/** Path parameters shared by every schema operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for the list operation. */
export interface ListSchemasParams extends ScopeParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters for operations on a single schema. */
export interface SchemaParams extends ScopeParams {
  schemaId: string;
  ifMatch?: string;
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

function segment(value: string, label: string): string {
  if (value.length === 0 || value.includes("/") || value.includes("..")) {
    throw new Error(`Invalid ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management Schema API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const schemas = await client.listSchemas({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** Fill `{placeholders}` of an OpenAPI path template. */
  private expandPath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = values[key];
      if (raw === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return segment(raw, key);
    });
  }

  private scopeQuery(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
  }

  /** `GET /schemas` — lists a collection of schemas registered with the service instance. */
  async listSchemas(
    params: ListSchemasParams,
    options: RequestOptions = {}
  ): Promise<GlobalSchemaCollection> {
    const path = this.expandPath(SCHEMAS_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<GlobalSchemaCollection>(
      "GET",
      path,
      { $filter: params.filter, $top: params.top, $skip: params.skip, ...this.scopeQuery() },
      options
    );
  }

  /** `HEAD /schemas/{schemaId}` — gets the entity state (Etag) of a schema. */
  async getSchemaEntityTag(params: SchemaParams, options: RequestOptions = {}): Promise<string> {
    const response = await this.requestRaw(
      "HEAD",
      this.schemaPath(params),
      this.scopeQuery(),
      options
    );
    return response.headers.get("ETag") ?? "";
  }

  /** `GET /schemas/{schemaId}` — gets the details of a schema. */
  async getSchema(
    params: SchemaParams,
    options: RequestOptions = {}
  ): Promise<GlobalSchemaContract> {
    return this.request<GlobalSchemaContract>(
      "GET",
      this.schemaPath(params),
      this.scopeQuery(),
      options
    );
  }

  /** `PUT /schemas/{schemaId}` — creates or updates a schema. */
  async createOrUpdateSchema(
    params: SchemaParams,
    body: GlobalSchemaContract,
    options: RequestOptions = {}
  ): Promise<GlobalSchemaContract> {
    return this.request<GlobalSchemaContract>(
      "PUT",
      this.schemaPath(params),
      this.scopeQuery(),
      options,
      body,
      params.ifMatch ? { "If-Match": params.ifMatch } : undefined
    );
  }

  /** `DELETE /schemas/{schemaId}` — deletes a schema. */
  async deleteSchema(params: SchemaParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "DELETE",
      this.schemaPath(params),
      this.scopeQuery(),
      options,
      params.ifMatch ? { "If-Match": params.ifMatch } : undefined
    );
  }

  private schemaPath(params: SchemaParams): string {
    return this.expandPath(SCHEMA_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      schemaId: params.schemaId,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, options, extraHeaders, body);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders?: Record<string, string>,
    body?: unknown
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
