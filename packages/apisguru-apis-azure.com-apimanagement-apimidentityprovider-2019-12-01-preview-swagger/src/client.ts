/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity
 * Provider API
 * (`apisguru-apis-azure.com-apimanagement-apimidentityprovider-2019-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const COLLECTION = `${SERVICE}/identityProviders`;
const ITEM = `${COLLECTION}/{identityProviderName}`;
const SECRETS = `${ITEM}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION, operationId: "IdentityProvider_ListByService" },
  { method: "DELETE", path: ITEM, operationId: "IdentityProvider_Delete" },
  { method: "GET", path: ITEM, operationId: "IdentityProvider_Get" },
  { method: "HEAD", path: ITEM, operationId: "IdentityProvider_GetEntityTag" },
  { method: "PATCH", path: ITEM, operationId: "IdentityProvider_Update" },
  { method: "PUT", path: ITEM, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "POST", path: SECRETS, operationId: "IdentityProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identity Provider Type identifier. */
export type IdentityProviderNameType = "facebook" | "google" | "microsoft" | "twitter" | "aad" | "aadB2C";

/** Identity Provider Base Parameter Properties. */
export interface IdentityProviderBaseParameters {
  /** List of Allowed Tenants when configuring Azure Active Directory login. */
  readonly allowedTenants?: readonly string[];
  /** OpenID Connect discovery endpoint hostname for AAD or AAD B2C. */
  readonly authority?: string;
  /** Password Reset Policy Name. Only applies to AAD B2C Identity Provider. */
  readonly passwordResetPolicyName?: string;
  /** Profile Editing Policy Name. Only applies to AAD B2C Identity Provider. */
  readonly profileEditingPolicyName?: string;
  /** Signin Policy Name. Only applies to AAD B2C Identity Provider. */
  readonly signinPolicyName?: string;
  /** The TenantId to use instead of Common when logging into Active Directory. */
  readonly signinTenant?: string;
  /** Signup Policy Name. Only applies to AAD B2C Identity Provider. */
  readonly signupPolicyName?: string;
  /** Identity Provider Type identifier. */
  readonly type?: IdentityProviderNameType;
}

/** The external Identity Provider contract used by the API Management developer portal. */
export interface IdentityProviderContract extends IdentityProviderBaseParameters {
  /** Client Id of the Application in the external Identity Provider. */
  readonly clientId: string;
  /** Client secret of the Application in external Identity Provider. */
  readonly clientSecret: string;
}

/** Identity Provider details as returned by the service. */
export interface IdentityProviderDetails extends IdentityProviderContract {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
}

/** Parameters supplied to the Update Identity Provider operation. */
export interface IdentityProviderUpdateParameters extends IdentityProviderBaseParameters {
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** List of all the Identity Providers configured on the service instance. */
export interface IdentityProviderList {
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Identity Provider configuration values. */
  readonly value?: readonly IdentityProviderDetails[];
}

/** Client or app secret used in IdentityProviders, Aad, OpenID or OAuth. */
export interface ClientSecretContract {
  /** Client or app secret used in IdentityProviders, Aad, OpenID or OAuth. */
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
  /** Default `api-version` query value (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters addressing a single identity provider. */
export interface IdentityProviderParams extends ServiceParams {
  readonly identityProviderName: IdentityProviderNameType;
}

/** Parameters of the `IdentityProvider_Delete` operation. */
export interface DeleteIdentityProviderParams extends IdentityProviderParams {
  /** The entity state (Etag) version of the identity provider to delete, or `*`. */
  readonly ifMatch: string;
}

/** Parameters of the `IdentityProvider_Update` operation. */
export interface UpdateIdentityProviderParams extends IdentityProviderParams {
  /** The entity state (Etag) version of the identity provider to update, or `*`. */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly parameters: IdentityProviderUpdateParameters;
}

/** Parameters of the `IdentityProvider_CreateOrUpdate` operation. */
export interface CreateOrUpdateIdentityProviderParams extends IdentityProviderParams {
  /** ETag required when updating an existing entity, omitted when creating one. */
  readonly ifMatch?: string;
  /** Create parameters. */
  readonly parameters: IdentityProviderContract;
}

/** Result of the `IdentityProvider_Get` operation, including the entity ETag. */
export interface IdentityProviderGetResult {
  readonly etag: string | null;
  readonly body: IdentityProviderDetails;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const IDENTITY_PROVIDER_NAMES = new Set<string>(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"]);
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
}

function identityProviderSegment(value: string): string {
  if (!IDENTITY_PROVIDER_NAMES.has(value)) {
    throw new Error(`Invalid identityProviderName: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Management Identity Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const providers = await client.listIdentityProviders({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Concrete path of the identity provider collection for the given service. */
  identityProvidersPath(params: ServiceParams): string {
    return COLLECTION.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single identity provider configuration. */
  identityProviderPath(params: IdentityProviderParams): string {
    return `${this.identityProvidersPath(params)}/${identityProviderSegment(params.identityProviderName)}`;
  }

  /** Concrete path of the client secret operation for a single identity provider. */
  identityProviderSecretsPath(params: IdentityProviderParams): string {
    return `${this.identityProviderPath(params)}/listSecrets`;
  }

  /** `GET .../identityProviders` */
  async listIdentityProviders(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderList> {
    return this.request<IdentityProviderList>("GET", this.identityProvidersPath(params), {}, options);
  }

  /** `DELETE .../identityProviders/{identityProviderName}` */
  async deleteIdentityProvider(
    params: DeleteIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", this.identityProviderPath(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `GET .../identityProviders/{identityProviderName}` */
  async getIdentityProvider(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderGetResult> {
    const path = this.identityProviderPath(params);
    const response = await this.send(
      "GET",
      this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion }),
      undefined,
      options,
      {}
    );
    const parsed = parseBody(await response.text(), response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
    }
    return { etag: response.headers.get("ETag"), body: parsed as IdentityProviderDetails };
  }

  /** `HEAD .../identityProviders/{identityProviderName}` */
  async getIdentityProviderEntityTag(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<string | null> {
    const path = this.identityProviderPath(params);
    const response = await this.send(
      "HEAD",
      this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion }),
      undefined,
      options,
      {}
    );
    if (!response.ok) {
      const parsed = parseBody(await response.text(), false);
      throw new ApiError(`HTTP ${response.status} for HEAD ${path}`, response.status, parsed);
    }
    return response.headers.get("ETag");
  }

  /** `PATCH .../identityProviders/{identityProviderName}` */
  async updateIdentityProvider(
    params: UpdateIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PATCH",
      this.identityProviderPath(params),
      {},
      options,
      params.parameters,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../identityProviders/{identityProviderName}` */
  async createOrUpdateIdentityProvider(
    params: CreateOrUpdateIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderDetails | undefined> {
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    return this.request<IdentityProviderDetails | undefined>(
      "PUT",
      this.identityProviderPath(params),
      {},
      options,
      params.parameters,
      extraHeaders
    );
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` */
  async listIdentityProviderSecrets(
    params: IdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      this.identityProviderSecretsPath(params),
      {},
      options
    );
  }

  private async send(
    method: string,
    url: URL,
    payload: string | undefined,
    options: RequestOptions,
    extraHeaders: Record<string, string>
  ): Promise<Response> {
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
      if (this.accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      return await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response = await this.send(method, url, payload, options, extraHeaders);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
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
