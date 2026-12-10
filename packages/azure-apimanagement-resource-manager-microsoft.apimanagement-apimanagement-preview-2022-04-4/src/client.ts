/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity Provider
 * service (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-4`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders",
    operationId: "IdentityProvider_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}/listSecrets",
    operationId: "IdentityProvider_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Identity provider type discriminator. */
export type IdentityProviderType =
  | "facebook"
  | "google"
  | "microsoft"
  | "twitter"
  | "aad"
  | "aadB2C";

/** Identity provider entity configuration. */
export interface IdentityProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: IdentityProviderType;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly allowedTenants?: readonly string[];
  readonly signupPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly passwordResetPolicyName?: string;
  readonly authority?: string;
}

/** Create parameters for an identity provider. */
export interface IdentityProviderCreateContract {
  readonly clientId: string;
  readonly clientSecret?: string;
  readonly type?: IdentityProviderType;
  readonly allowedTenants?: readonly string[];
  readonly signupPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly passwordResetPolicyName?: string;
  readonly authority?: string;
}

/** Update parameters for an identity provider. */
export interface IdentityProviderUpdateParameters {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly type?: IdentityProviderType;
  readonly allowedTenants?: readonly string[];
  readonly signupPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly passwordResetPolicyName?: string;
  readonly authority?: string;
}

/** Paged list of identity providers configured on a service. */
export interface IdentityProviderList {
  readonly value?: readonly IdentityProviderContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Client secret details of an identity provider. */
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for routes addressing one identity provider. */
export interface IdentityProviderParams extends ServiceParams {
  identityProviderName: string;
}

/** Parameters for the create-or-update route. */
export interface CreateOrUpdateParams extends IdentityProviderParams {
  ifMatch?: string;
}

/** Parameters for the update and delete routes. */
export interface MutateParams extends IdentityProviderParams {
  ifMatch: string;
}

/** Body and options for the create-or-update route. */
export interface CreateOrUpdateInput extends CreateOrUpdateParams {
  body: IdentityProviderCreateContract;
}

/** Body and options for the update route. */
export interface UpdateInput extends MutateParams {
  body: IdentityProviderUpdateParameters;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const IDENTITY_PROVIDERS_BASE = `${SERVICE_BASE}/identityProviders`;
const IDENTITY_PROVIDER_ITEM = `${IDENTITY_PROVIDERS_BASE}/{identityProviderName}`;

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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function itemPathParams(params: IdentityProviderParams): Record<string, PathValue> {
  return {
    ...servicePathParams(params),
    identityProviderName: params.identityProviderName,
  };
}

/**
 * Typed client for the Azure API Management identity provider service.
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
    return this.request<IdentityProviderList>("GET", IDENTITY_PROVIDERS_BASE, servicePathParams(params), {}, options);
  }

  /** `HEAD .../identityProviders/{identityProviderName}` — reads the entity tag. */
  async identityProviderGetEntityTag(params: IdentityProviderParams, options: RequestOptions = {}): Promise<string | undefined> {
    const result = await this.requestWithHeaders("HEAD", IDENTITY_PROVIDER_ITEM, itemPathParams(params), {}, undefined, options);
    return result.headers.get("ETag") ?? undefined;
  }

  /** `GET .../identityProviders/{identityProviderName}` — reads the configuration. */
  async identityProviderGet(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>("GET", IDENTITY_PROVIDER_ITEM, itemPathParams(params), {}, options);
  }

  /** `PUT .../identityProviders/{identityProviderName}` — creates or updates the configuration. */
  async identityProviderCreateOrUpdate(
    input: CreateOrUpdateInput,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>(
      "PUT",
      IDENTITY_PROVIDER_ITEM,
      itemPathParams(input),
      {},
      options,
      input.body,
      input.ifMatch === undefined ? {} : { "If-Match": input.ifMatch }
    );
  }

  /** `PATCH .../identityProviders/{identityProviderName}` — updates the configuration. */
  async identityProviderUpdate(
    input: UpdateInput,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>(
      "PATCH",
      IDENTITY_PROVIDER_ITEM,
      itemPathParams(input),
      {},
      options,
      input.body,
      { "If-Match": input.ifMatch }
    );
  }

  /** `DELETE .../identityProviders/{identityProviderName}` — deletes the configuration. */
  async identityProviderDelete(params: MutateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", IDENTITY_PROVIDER_ITEM, itemPathParams(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` — reads the client secret. */
  async identityProviderListSecrets(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      `${IDENTITY_PROVIDER_ITEM}/listSecrets`,
      itemPathParams(params),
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
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const result = await this.requestWithHeaders(method, pathTemplate, pathParams, query, body, options, extraHeaders);
    return result.body as T;
  }

  private async requestWithHeaders(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<{ body: unknown; headers: Headers }> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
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
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { body: parsed, headers: response.headers };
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
