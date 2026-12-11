/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity Provider service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-5`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const IDENTITY_PROVIDERS_PATH = `${SERVICE_BASE}/identityProviders`;
const IDENTITY_PROVIDER_PATH = `${IDENTITY_PROVIDERS_PATH}/{identityProviderName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: IDENTITY_PROVIDERS_PATH, operationId: "IdentityProvider_ListByService" },
  { method: "HEAD", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_GetEntityTag" },
  { method: "GET", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_Get" },
  { method: "PUT", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "PATCH", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_Update" },
  { method: "DELETE", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_Delete" },
  {
    method: "POST",
    path: `${IDENTITY_PROVIDER_PATH}/listSecrets`,
    operationId: "IdentityProvider_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Identity provider type identifier. */
export type IdentityProviderType =
  | "facebook"
  | "google"
  | "microsoft"
  | "twitter"
  | "aad"
  | "aadB2C";

/** Identity Provider details. */
export interface IdentityProviderContract {
  readonly id?: string;
  readonly type?: IdentityProviderType;
  readonly name?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly allowedTenants?: readonly string[];
  readonly authority?: string;
  readonly signinTenant?: string;
  readonly passwordResetPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly signupPolicyName?: string;
}

/** Identity Provider update contract details. */
export type IdentityProviderUpdateParameters = IdentityProviderContract;

/** Identity Provider create contract details. */
export type IdentityProviderCreateContract = IdentityProviderContract;

/** Paged identity provider list representation. */
export interface IdentityProviderList {
  readonly value?: readonly IdentityProviderContract[];
  readonly nextLink?: string;
}

/** Client secret details of an identity provider. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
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
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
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
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the identity provider entity routes. */
export interface IdentityProviderParams extends ServiceParams {
  readonly identityProviderName: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

type ResponseType = "json" | "text" | "none";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly contentType?: string;
  readonly responseType?: ResponseType;
  readonly options: RequestOptions;
}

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

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (text.length === 0 || responseType === "none") {
    return undefined;
  }
  if (responseType === "text") {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function identityProviderPathParams(params: IdentityProviderParams): Record<string, PathValue> {
  return { ...servicePathParams(params), identityProviderName: params.identityProviderName };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management Identity Provider service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const providers = await client.identityProviderListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** `GET .../identityProviders` — lists a collection of identity providers in the service instance. */
  async identityProviderListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<IdentityProviderList> {
    return this.request<IdentityProviderList>("GET", IDENTITY_PROVIDERS_PATH, {
      pathParams: servicePathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../identityProviders/{identityProviderName}` — gets the entity state (ETag) version. */
  async identityProviderGetEntityTag(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("HEAD", IDENTITY_PROVIDER_PATH, {
      pathParams: identityProviderPathParams(params),
      responseType: "none",
      options,
    });
  }

  /** `GET .../identityProviders/{identityProviderName}` — gets the identity provider configuration. */
  async identityProviderGet(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("GET", IDENTITY_PROVIDER_PATH, {
      pathParams: identityProviderPathParams(params),
      options,
    });
  }

  /** `PUT .../identityProviders/{identityProviderName}` — creates or updates the identity provider. */
  async identityProviderCreateOrUpdate(
    params: IdentityProviderParams,
    body: IdentityProviderCreateContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("PUT", IDENTITY_PROVIDER_PATH, {
      pathParams: identityProviderPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PATCH .../identityProviders/{identityProviderName}` — updates an existing identity provider. */
  async identityProviderUpdate(
    params: IdentityProviderParams,
    body: IdentityProviderUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("PATCH", IDENTITY_PROVIDER_PATH, {
      pathParams: identityProviderPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../identityProviders/{identityProviderName}` — deletes the identity provider. */
  async identityProviderDelete(
    params: IdentityProviderParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", IDENTITY_PROVIDER_PATH, {
      pathParams: identityProviderPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` — gets the client secret. */
  async identityProviderListSecrets(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>("POST", `${IDENTITY_PROVIDER_PATH}/listSecrets`, {
      pathParams: identityProviderPathParams(params),
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          const contentType = config.contentType ?? JSON_CONTENT_TYPE;
          headers.set("Content-Type", contentType);
          body = contentType === JSON_CONTENT_TYPE ? JSON.stringify(config.body) : String(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status, responseType);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
