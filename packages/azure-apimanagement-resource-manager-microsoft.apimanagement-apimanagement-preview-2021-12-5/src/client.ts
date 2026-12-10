/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity Provider
 * service (`azure-apimanagement-...-preview-2021-12-5`).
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

const PROVIDER_PATH = `${SERVICE_BASE}/identityProviders/{identityProviderName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SERVICE_BASE}/identityProviders`,
    operationId: "IdentityProvider_ListByService",
  },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "IdentityProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_PATH, operationId: "IdentityProvider_Get" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "IdentityProvider_Update" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "IdentityProvider_Delete" },
  {
    method: "POST",
    path: `${PROVIDER_PATH}/listSecrets`,
    operationId: "IdentityProvider_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Identity provider type identifiers supported by Azure API Management. */
export type IdentityProviderType =
  | "facebook"
  | "google"
  | "microsoft"
  | "twitter"
  | "aad"
  | "aadB2C";

/** Identity provider contract returned by the service. */
export interface IdentityProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: IdentityProviderContractProperties;
}

/** Identity provider configuration properties. */
export interface IdentityProviderContractProperties {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly type?: IdentityProviderType;
  readonly allowedTenants?: readonly string[];
  readonly authority?: string;
  readonly signupPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly passwordResetPolicyName?: string;
  readonly signinTenant?: string;
}

/** Paged collection of identity providers. */
export interface IdentityProviderList {
  readonly value?: readonly IdentityProviderContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Create payload for an identity provider. */
export interface IdentityProviderCreateContract {
  readonly properties: IdentityProviderContractProperties;
}

/** Update payload for an identity provider. */
export interface IdentityProviderUpdateParameters {
  readonly properties: IdentityProviderContractProperties;
}

/** Client secret returned by the listSecrets operation. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
  /** `If-Match` header value (required for update/delete operations). */
  ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for a single identity provider route. */
export interface IdentityProviderParams extends ServiceParams {
  identityProviderName: string;
}

/** Parameters for the create-or-update operation. */
export interface CreateOrUpdateParams extends IdentityProviderParams {
  body: IdentityProviderCreateContract;
  ifMatch?: string;
}

/** Parameters for the update operation. */
export interface UpdateParams extends IdentityProviderParams {
  body: IdentityProviderUpdateParameters;
  ifMatch: string;
}

/** Parameters for the delete operation. */
export interface DeleteParams extends IdentityProviderParams {
  ifMatch: string;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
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

  /** `GET .../service/{serviceName}/identityProviders` — lists configured identity providers. */
  async identityProviderListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderList> {
    return this.request<IdentityProviderList>("GET", `${SERVICE_BASE}/identityProviders`, servicePathParams(params), {}, options);
  }

  /** `HEAD .../identityProviders/{identityProviderName}` — reads the entity tag. */
  async identityProviderGetEntityTag(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<{ etag: string | null }> {
    const response = await this.requestRaw("HEAD", PROVIDER_PATH, providerPathParams(params), {}, options, undefined);
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../identityProviders/{identityProviderName}` — reads one identity provider. */
  async identityProviderGet(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("GET", PROVIDER_PATH, providerPathParams(params), {}, options);
  }

  /** `PUT .../identityProviders/{identityProviderName}` — creates or updates a provider. */
  async identityProviderCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>(
      "PUT",
      PROVIDER_PATH,
      providerPathParams(params),
      {},
      { ...options, ifMatch: params.ifMatch ?? options.ifMatch },
      params.body
    );
  }

  /** `PATCH .../identityProviders/{identityProviderName}` — updates a provider. */
  async identityProviderUpdate(
    params: UpdateParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>(
      "PATCH",
      PROVIDER_PATH,
      providerPathParams(params),
      {},
      { ...options, ifMatch: params.ifMatch },
      params.body
    );
  }

  /** `DELETE .../identityProviders/{identityProviderName}` — deletes a provider. */
  async identityProviderDelete(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("DELETE", PROVIDER_PATH, providerPathParams(params), {}, { ...options, ifMatch: params.ifMatch }, undefined);
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` — reads the client secret. */
  async identityProviderListSecrets(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      `${PROVIDER_PATH}/listSecrets`,
      providerPathParams(params),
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

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.requestRaw(method, pathTemplate, pathParams, query, options, body);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async requestRaw(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body: unknown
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
        const parsed = parseBody(text, false, response.status);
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function providerPathParams(params: IdentityProviderParams): Record<string, PathValue> {
  return {
    ...servicePathParams(params),
    identityProviderName: params.identityProviderName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
