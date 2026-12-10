/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity Provider
 * resource provider (`apisguru-apis-azure.com-apimanagement-apimidentityprovider-2018-01-01-swagger`).
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    operationId: "IdentityProvider_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Identity Provider type identifier. */
export type IdentityProviderType = "facebook" | "google" | "microsoft" | "twitter" | "aad" | "aadB2C";

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Identity Provider base parameters shared by create, update and read payloads. */
export interface IdentityProviderBaseParameters {
  readonly allowedTenants?: readonly string[];
  readonly passwordResetPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly signupPolicyName?: string;
  readonly type?: IdentityProviderType;
}

/** Identity Provider contract properties. */
export interface IdentityProviderContractProperties extends IdentityProviderBaseParameters {
  readonly clientId: string;
  readonly clientSecret: string;
}

/** Identity Provider details. */
export interface IdentityProviderContract extends Resource {
  readonly properties?: IdentityProviderContractProperties;
}

/** Parameters supplied to the Update Identity Provider operation. */
export interface IdentityProviderUpdateProperties extends IdentityProviderBaseParameters {
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Parameters supplied to update Identity Provider. */
export interface IdentityProviderUpdateParameters {
  readonly properties?: IdentityProviderUpdateProperties;
}

/** List of all the Identity Providers configured on the service instance. */
export interface IdentityProviderList {
  readonly nextLink?: string;
  readonly value?: readonly IdentityProviderContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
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

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single identity provider entity. */
export interface IdentityProviderParams extends ServiceParams {
  readonly identityProviderName: IdentityProviderType | string;
}

/** Mutating identity provider payloads carry the required `If-Match` header. */
export interface IdentityProviderDeleteParams extends IdentityProviderParams {
  readonly ifMatch: string;
}

/** Update payload plus the required entity tag precondition. */
export interface IdentityProviderUpdateParams extends IdentityProviderParams {
  readonly ifMatch: string;
  readonly body: IdentityProviderUpdateParameters;
}

/** Create or update payload; `ifMatch` is required only when updating. */
export interface IdentityProviderUpsertParams extends IdentityProviderParams {
  readonly ifMatch?: string;
  readonly body: IdentityProviderContract;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const COLLECTION_PATH = `${SERVICE_BASE}/identityProviders`;
const ENTITY_PATH = `${COLLECTION_PATH}/{identityProviderName}`;

interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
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

function entityPathParams(params: IdentityProviderParams): Record<string, PathValue> {
  return { ...servicePathParams(params), identityProviderName: params.identityProviderName };
}

/**
 * Typed client for the Azure API Management Identity Provider resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const providers = await client.identityProviderListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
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

  /** `GET .../identityProviders` — lists a collection of Identity Provider configured in the specified service instance. */
  async identityProviderListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderList> {
    const response = await this.request<IdentityProviderList>(
      "GET",
      COLLECTION_PATH,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `DELETE .../identityProviders/{identityProviderName}` — deletes the specified identity provider configuration. */
  async identityProviderDelete(params: IdentityProviderDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      ENTITY_PATH,
      entityPathParams(params),
      {},
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../identityProviders/{identityProviderName}` — gets the configuration details of the identity Provider. */
  async identityProviderGet(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    const response = await this.request<IdentityProviderContract>(
      "GET",
      ENTITY_PATH,
      entityPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `HEAD .../identityProviders/{identityProviderName}` — gets the entity state (ETag) version of the identityProvider. */
  async identityProviderGetEntityTag(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", ENTITY_PATH, entityPathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `PATCH .../identityProviders/{identityProviderName}` — updates an existing IdentityProvider configuration. */
  async identityProviderUpdate(
    params: IdentityProviderUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PATCH",
      ENTITY_PATH,
      entityPathParams(params),
      {},
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../identityProviders/{identityProviderName}` — creates or updates the IdentityProvider configuration. */
  async identityProviderCreateOrUpdate(
    params: IdentityProviderUpsertParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    const extraHeaders: Record<string, string> = params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch };
    const response = await this.request<IdentityProviderContract>(
      "PUT",
      ENTITY_PATH,
      entityPathParams(params),
      {},
      options,
      params.body,
      extraHeaders
    );
    return response.data;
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
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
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
