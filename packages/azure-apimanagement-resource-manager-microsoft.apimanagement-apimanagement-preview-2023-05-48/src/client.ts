/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-48`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RESOURCE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RESOURCE_BASE, operationId: "NamedValue_ListByService" },
  { method: "HEAD", path: `${RESOURCE_BASE}/{namedValueId}`, operationId: "NamedValue_GetEntityTag" },
  { method: "GET", path: `${RESOURCE_BASE}/{namedValueId}`, operationId: "NamedValue_Get" },
  { method: "PUT", path: `${RESOURCE_BASE}/{namedValueId}`, operationId: "NamedValue_CreateOrUpdate" },
  { method: "PATCH", path: `${RESOURCE_BASE}/{namedValueId}`, operationId: "NamedValue_Update" },
  { method: "DELETE", path: `${RESOURCE_BASE}/{namedValueId}`, operationId: "NamedValue_Delete" },
  { method: "POST", path: `${RESOURCE_BASE}/{namedValueId}/listValue`, operationId: "NamedValue_ListValue" },
  { method: "POST", path: `${RESOURCE_BASE}/{namedValueId}/refreshSecret`, operationId: "NamedValue_RefreshSecret" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload used for request bodies and decoded responses. */
export type JsonObject = Record<string, unknown>;

/** Default API version taken from the OpenAPI document. */
export const DEFAULT_API_VERSION = "2023-05-01-preview";

/** Default service root taken from the OpenAPI document servers block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization` on every request. */
  token?: string;
  /** Default `api-version` query parameter. */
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

/** Scope shared by every NamedValue operation. */
export interface NamedValueScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Scope plus the targeted named value identifier. */
export interface NamedValueTarget extends NamedValueScope {
  namedValueId: string;
}

/** Parameters of `GET .../namedValues`. */
export interface ListNamedValuesParams extends NamedValueScope {
  filter?: string;
  top?: number;
  skip?: number;
  isKeyVaultRefreshFailed?: boolean;
}

/** Optional conditional-request header for create operations. */
export interface CreateOrUpdateNamedValueParams extends NamedValueTarget {
  body: JsonObject;
  ifMatch?: string;
}

/** Parameters of `PATCH .../namedValues/{namedValueId}`. */
export interface UpdateNamedValueParams extends NamedValueTarget {
  body: JsonObject;
  ifMatch: string;
}

/** Parameters of `DELETE .../namedValues/{namedValueId}`. */
export interface DeleteNamedValueParams extends NamedValueTarget {
  ifMatch: string;
}

/** Result of an operation that only returns headers/status. */
export interface HeaderResult {
  readonly status: number;
  readonly etag: string | null;
  readonly location: string | null;
  readonly azureAsyncOperation: string | null;
}

/** Decoded response with the entity metadata headers of the Azure API. */
export interface NamedValueResult<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly location: string | null;
  readonly azureAsyncOperation: string | null;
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management NamedValue API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listNamedValues({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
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

  /** `GET .../namedValues` — lists named values in a service instance. */
  async listNamedValues(
    params: ListNamedValuesParams,
    options: RequestOptions = {}
  ): Promise<NamedValueResult<JsonObject>> {
    return this.requestJson<JsonObject>(
      "GET",
      fillPath(RESOURCE_BASE, this.scopeValues(params)),
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      {},
      options
    );
  }

  /** `HEAD .../namedValues/{namedValueId}` — reads the entity ETag. */
  async getNamedValueEntityTag(params: NamedValueTarget, options: RequestOptions = {}): Promise<HeaderResult> {
    return this.requestHeaders(
      "HEAD",
      fillPath(`${RESOURCE_BASE}/{namedValueId}`, { ...this.scopeValues(params), namedValueId: params.namedValueId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      {},
      options
    );
  }

  /** `GET .../namedValues/{namedValueId}` — reads one named value (no secret). */
  async getNamedValue(params: NamedValueTarget, options: RequestOptions = {}): Promise<NamedValueResult<JsonObject>> {
    return this.requestJson<JsonObject>(
      "GET",
      fillPath(`${RESOURCE_BASE}/{namedValueId}`, { ...this.scopeValues(params), namedValueId: params.namedValueId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `PUT .../namedValues/{namedValueId}` — creates or replaces a named value. */
  async createOrUpdateNamedValue(
    params: CreateOrUpdateNamedValueParams,
    options: RequestOptions = {}
  ): Promise<NamedValueResult<JsonObject>> {
    return this.requestJson<JsonObject>(
      "PUT",
      fillPath(`${RESOURCE_BASE}/{namedValueId}`, { ...this.scopeValues(params), namedValueId: params.namedValueId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      options
    );
  }

  /** `PATCH .../namedValues/{namedValueId}` — updates a named value. */
  async updateNamedValue(
    params: UpdateNamedValueParams,
    options: RequestOptions = {}
  ): Promise<NamedValueResult<JsonObject>> {
    return this.requestJson<JsonObject>(
      "PATCH",
      fillPath(`${RESOURCE_BASE}/{namedValueId}`, { ...this.scopeValues(params), namedValueId: params.namedValueId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { "If-Match": params.ifMatch },
      options
    );
  }

  /** `DELETE .../namedValues/{namedValueId}` — deletes a named value. */
  async deleteNamedValue(params: DeleteNamedValueParams, options: RequestOptions = {}): Promise<HeaderResult> {
    return this.requestHeaders(
      "DELETE",
      fillPath(`${RESOURCE_BASE}/{namedValueId}`, { ...this.scopeValues(params), namedValueId: params.namedValueId }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      { "If-Match": params.ifMatch },
      options
    );
  }

  /** `POST .../namedValues/{namedValueId}/listValue` — reads the named value secret. */
  async listNamedValueSecret(
    params: NamedValueTarget,
    options: RequestOptions = {}
  ): Promise<NamedValueResult<JsonObject>> {
    return this.requestJson<JsonObject>(
      "POST",
      fillPath(`${RESOURCE_BASE}/{namedValueId}/listValue`, {
        ...this.scopeValues(params),
        namedValueId: params.namedValueId,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `POST .../namedValues/{namedValueId}/refreshSecret` — refreshes the secret from Key Vault. */
  async refreshNamedValueSecret(
    params: NamedValueTarget,
    options: RequestOptions = {}
  ): Promise<NamedValueResult<JsonObject>> {
    return this.requestJson<JsonObject>(
      "POST",
      fillPath(`${RESOURCE_BASE}/{namedValueId}/refreshSecret`, {
        ...this.scopeValues(params),
        namedValueId: params.namedValueId,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  private scopeValues(params: NamedValueScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<NamedValueResult<T>> {
    const response = await this.send(method, path, query, body, extraHeaders, options);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
    return {
      status: response.status,
      etag: response.headers.get("ETag"),
      location: response.headers.get("location"),
      azureAsyncOperation: response.headers.get("Azure-AsyncOperation"),
      body: parsed as T,
    };
  }

  private async requestHeaders(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<HeaderResult> {
    const response = await this.send(method, path, query, undefined, extraHeaders, options);
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
    }
    return {
      status: response.status,
      etag: response.headers.get("ETag"),
      location: response.headers.get("location"),
      azureAsyncOperation: response.headers.get("Azure-AsyncOperation"),
    };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    extraHeaders: Record<string, string>,
    options: RequestOptions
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return response;
      } catch (error) {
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
