/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-40`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues",
    operationId: "NamedValue_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/listValue",
    operationId: "NamedValue_ListValue",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/refreshSecret",
    operationId: "NamedValue_RefreshSecret",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload used for request bodies and decoded responses. */
export type JsonObject = Record<string, unknown>;

/** API Management named value entity as returned by the service. */
export interface NamedValueContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
}

/** Paged collection of named values (`nextLink` pagination). */
export interface NamedValueCollection extends JsonObject {
  value?: NamedValueContract[];
  nextLink?: string;
}

/** Secret payload returned by the `listValue` operation. */
export interface NamedValueSecretContract extends JsonObject {
  value?: string;
}

/** Path parameters shared by every operation. */
export interface ResourcePath {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of operations addressing a single named value. */
export interface NamedValuePath extends ResourcePath {
  namedValueId: string;
}

/** Query parameters accepted by `NamedValue_ListByService`. */
export interface ListNamedValuesParams extends ResourcePath {
  $filter?: string;
  $top?: number;
  $skip?: number;
  isKeyVaultRefreshFailed?: boolean;
  apiVersion?: string;
}

/** Options for `NamedValue_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends NamedValuePath {
  body: JsonObject;
  ifMatch?: string;
  apiVersion?: string;
}

/** Options for `NamedValue_Update`. */
export interface UpdateParams extends NamedValuePath {
  body: JsonObject;
  ifMatch: string;
  apiVersion?: string;
}

/** Options for `NamedValue_Delete`. */
export interface DeleteParams extends NamedValuePath {
  ifMatch: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** `api-version` query value (default `2021-04-01-preview`). */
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

/** Decoded response of a single operation. */
export interface ApiResponse<T> {
  readonly status: number;
  readonly headers: Headers;
  readonly body: T;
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Management NamedValue API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listNamedValues({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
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

  /** The concrete service collection path for the given resource. */
  servicePath(path: ResourcePath): string {
    return SERVICE_ROOT.replace("{subscriptionId}", encodeSegment(path.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(path.resourceGroupName))
      .replace("{serviceName}", encodeSegment(path.serviceName));
  }

  /** The concrete single-entity path for the given resource. */
  namedValuePath(path: NamedValuePath): string {
    return `${this.servicePath(path)}/${encodeSegment(path.namedValueId)}`;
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

  /** `GET /namedValues` — lists named values of a service instance. */
  async listNamedValues(
    params: ListNamedValuesParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<NamedValueCollection>> {
    return this.request<NamedValueCollection>("GET", this.servicePath(params), {
      "$filter": params.$filter,
      "$top": params.$top,
      "$skip": params.$skip,
      isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
      "api-version": params.apiVersion ?? this.apiVersion,
    }, options);
  }

  /** `HEAD /namedValues/{namedValueId}` — reads the entity tag of a named value. */
  async getEntityTag(
    params: NamedValuePath,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("HEAD", this.namedValuePath(params), {
      "api-version": this.apiVersion,
    }, options);
  }

  /** `GET /namedValues/{namedValueId}` — reads a named value without its secret. */
  async get(
    params: NamedValuePath,
    options: RequestOptions = {}
  ): Promise<ApiResponse<NamedValueContract>> {
    return this.request<NamedValueContract>("GET", this.namedValuePath(params), {
      "api-version": this.apiVersion,
    }, options);
  }

  /** `PUT /namedValues/{namedValueId}` — creates or updates a named value. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<NamedValueContract>> {
    return this.request<NamedValueContract>(
      "PUT",
      this.namedValuePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {}
    );
  }

  /** `PATCH /namedValues/{namedValueId}` — updates an existing named value. */
  async update(
    params: UpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<NamedValueContract>> {
    return this.request<NamedValueContract>(
      "PATCH",
      this.namedValuePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE /namedValues/{namedValueId}` — deletes a named value. */
  async delete(params: DeleteParams, options: RequestOptions = {}): Promise<ApiResponse<undefined>> {
    return this.request<undefined>(
      "DELETE",
      this.namedValuePath(params),
      { "api-version": this.apiVersion },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `POST /namedValues/{namedValueId}/listValue` — reads the secret of a named value. */
  async listValue(
    params: NamedValuePath,
    options: RequestOptions = {}
  ): Promise<ApiResponse<NamedValueSecretContract>> {
    return this.request<NamedValueSecretContract>(
      "POST",
      `${this.namedValuePath(params)}/listValue`,
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `POST /namedValues/{namedValueId}/refreshSecret` — refreshes the secret of a named value. */
  async refreshSecret(
    params: NamedValuePath,
    options: RequestOptions = {}
  ): Promise<ApiResponse<NamedValueContract>> {
    return this.request<NamedValueContract>(
      "POST",
      `${this.namedValuePath(params)}/refreshSecret`,
      { "api-version": this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: JsonObject,
    extraHeaders: Record<string, string> = {}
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed as T };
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
