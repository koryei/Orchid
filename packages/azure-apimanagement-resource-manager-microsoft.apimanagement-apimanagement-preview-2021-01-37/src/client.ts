/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue
 * resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-37`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NAMED_VALUES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const NAMED_VALUE_PATH = `${NAMED_VALUES_PATH}/{namedValueId}`;
const NAMED_VALUE_SECRET_PATH = `${NAMED_VALUE_PATH}/listValue`;
const NAMED_VALUE_REFRESH_SECRET_PATH = `${NAMED_VALUE_PATH}/refreshSecret`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: NAMED_VALUES_PATH, operationId: "NamedValue_ListByService" },
  { method: "DELETE", path: NAMED_VALUE_PATH, operationId: "NamedValue_Delete" },
  { method: "GET", path: NAMED_VALUE_PATH, operationId: "NamedValue_Get" },
  { method: "HEAD", path: NAMED_VALUE_PATH, operationId: "NamedValue_GetEntityTag" },
  { method: "PATCH", path: NAMED_VALUE_PATH, operationId: "NamedValue_Update" },
  { method: "PUT", path: NAMED_VALUE_PATH, operationId: "NamedValue_CreateOrUpdate" },
  { method: "POST", path: NAMED_VALUE_SECRET_PATH, operationId: "NamedValue_ListValue" },
  { method: "POST", path: NAMED_VALUE_REFRESH_SECRET_PATH, operationId: "NamedValue_RefreshSecret" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** The Resource definition. */
export interface ResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** NamedValue Entity Base Parameters set. */
export interface NamedValueEntityBaseParameters {
  readonly secret?: boolean;
  readonly tags?: readonly string[];
}

/** NamedValue Contract properties. */
export interface NamedValueContractProperties extends NamedValueEntityBaseParameters {
  readonly displayName: string;
  readonly value?: string;
}

/** NamedValue details. */
export interface NamedValueContract extends ResourceBase {
  readonly properties?: NamedValueContractProperties;
}

/** Paged NamedValue list representation. */
export interface NamedValueList {
  readonly nextLink?: string;
  readonly value?: readonly NamedValueContract[];
}

/** Client or app secret used in IdentityProviders, Aad, OpenID or OAuth. */
export interface NamedValueSecretContract {
  readonly value?: string;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Payload accepted by the create operation. */
export interface NamedValueCreateContract extends ResourceBase {
  readonly properties?: NamedValueContractProperties;
}

/** Payload accepted by the update operation. */
export interface NamedValueUpdateParameters {
  readonly properties?: NamedValueContractProperties;
}

/** Shared path parameters of every NamedValue route. */
export interface NamedValueScope {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Path parameters addressing a single NamedValue. */
export interface NamedValueIdParams extends NamedValueScope {
  /** Identifier of the NamedValue. */
  namedValueId: string;
}

/** Parameters for `NamedValue_ListByService`. */
export interface ListByServiceParams extends NamedValueScope {
  /** OData filter over tags and displayName. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
  /** When true, only NamedValues whose Key Vault refresh failed are returned. */
  isKeyVaultRefreshFailed?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure API Management NamedValue provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.namedValueListByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../namedValues` — lists a collection of NamedValues in a service instance. */
  async namedValueListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<NamedValueList> {
    return this.request<NamedValueList>(
      "GET",
      NAMED_VALUES_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
      },
      options
    );
  }

  /** `DELETE .../namedValues/{namedValueId}` — deletes a specific NamedValue. */
  async namedValueDelete(params: NamedValueIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      NAMED_VALUE_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      { ...options, ifMatch: requiredIfMatch(options.ifMatch) }
    );
  }

  /** `GET .../namedValues/{namedValueId}` — gets the details of a NamedValue. */
  async namedValueGet(params: NamedValueIdParams, options: RequestOptions = {}): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "GET",
      NAMED_VALUE_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      options
    );
  }

  /** `HEAD .../namedValues/{namedValueId}` — gets the entity state (ETag) version. */
  async namedValueGetEntityTag(params: NamedValueIdParams, options: RequestOptions = {}): Promise<Headers> {
    return this.requestHeaders(
      "HEAD",
      NAMED_VALUE_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      options
    );
  }

  /** `PATCH .../namedValues/{namedValueId}` — updates the specific NamedValue. */
  async namedValueUpdate(
    params: NamedValueIdParams,
    body: NamedValueUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "PATCH",
      NAMED_VALUE_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      { ...options, ifMatch: requiredIfMatch(options.ifMatch) },
      body
    );
  }

  /** `PUT .../namedValues/{namedValueId}` — creates or updates a NamedValue. */
  async namedValueCreateOrUpdate(
    params: NamedValueIdParams,
    body: NamedValueCreateContract,
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "PUT",
      NAMED_VALUE_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      options,
      body
    );
  }

  /** `POST .../namedValues/{namedValueId}/listValue` — gets the secret value of the NamedValue. */
  async namedValueListValue(
    params: NamedValueIdParams,
    options: RequestOptions = {}
  ): Promise<NamedValueSecretContract> {
    return this.request<NamedValueSecretContract>(
      "POST",
      NAMED_VALUE_SECRET_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      options
    );
  }

  /** `POST .../namedValues/{namedValueId}/refreshSecret` — refreshes the secret of the NamedValue. */
  async namedValueRefreshSecret(
    params: NamedValueIdParams,
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "POST",
      NAMED_VALUE_REFRESH_SECRET_PATH,
      { ...scopeParams(params), namedValueId: params.namedValueId },
      {},
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseBody(text, false)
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, options, body);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestHeaders(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Headers> {
    const response = await this.send(method, pathTemplate, pathParams, query, options);
    return response.headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function scopeParams(params: NamedValueScope): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function requiredIfMatch(ifMatch: string | undefined): string {
  if (ifMatch === undefined) {
    throw new Error("If-Match header is required for this operation");
  }
  return ifMatch;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
