/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * Authorization Providers REST API (`2022-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS = `${SERVICE_ROOT}/authorizationProviders`;
const PROVIDER = `${PROVIDERS}/{authorizationProviderId}`;
const AUTHORIZATIONS = `${PROVIDER}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationId}`;
const ACCESS_POLICIES = `${AUTHORIZATION}/accessPolicies`;
const ACCESS_POLICY = `${ACCESS_POLICIES}/{authorizationAccessPolicyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROVIDERS, operationId: "AuthorizationProvider_ListByService" },
  { method: "GET", path: PROVIDER, operationId: "AuthorizationProvider_Get" },
  { method: "PUT", path: PROVIDER, operationId: "AuthorizationProvider_CreateOrUpdate" },
  { method: "DELETE", path: PROVIDER, operationId: "AuthorizationProvider_Delete" },
  { method: "GET", path: AUTHORIZATIONS, operationId: "Authorization_ListByAuthorizationProvider" },
  { method: "GET", path: AUTHORIZATION, operationId: "Authorization_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "Authorization_CreateOrUpdate" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "Authorization_Delete" },
  { method: "POST", path: `${AUTHORIZATION}/getLoginLinks`, operationId: "AuthorizationLoginLinks_Post" },
  { method: "POST", path: `${AUTHORIZATION}/confirmConsentCode`, operationId: "Authorization_ConfirmConsentCode" },
  { method: "GET", path: ACCESS_POLICIES, operationId: "AuthorizationAccessPolicy_ListByAuthorization" },
  { method: "GET", path: ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_Get" },
  { method: "PUT", path: ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_CreateOrUpdate" },
  { method: "DELETE", path: ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value exchanged with the ARM API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object exchanged with the ARM API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Generic ARM page of resources. */
export interface Page<T> {
  value?: T[];
  nextLink?: string;
  count?: number;
}

/** Authorization provider resource. */
export interface AuthorizationProviderContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

/** Authorization resource. */
export interface AuthorizationContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

/** Authorization access policy resource. */
export interface AuthorizationAccessPolicyContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: JsonObject;
}

/** Response of the authorization login links operation. */
export interface AuthorizationLoginResponseContract {
  postLoginRedirectUri?: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2022-09-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token provider (Azure AD `user_impersonation`). */
  getToken?: () => string | Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Path parameters shared by every operation of this API. */
export interface OperationParams {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters scoped to one authorization provider. */
export interface ProviderParams extends OperationParams {
  authorizationProviderId: string;
}

/** Path parameters scoped to one authorization. */
export interface AuthorizationParams extends ProviderParams {
  authorizationId: string;
}

/** Path parameters scoped to one authorization access policy. */
export interface AccessPolicyParams extends AuthorizationParams {
  authorizationAccessPolicyId: string;
}

/** OData paging/filtering query parameters. */
export interface ListParams {
  filter?: string;
  top?: number;
  skip?: number;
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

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

function listQuery(params: ListParams): Record<string, QueryValue> {
  return { "$filter": params.filter, "$top": params.top, "$skip": params.skip };
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure API Management authorization providers API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, getToken: () => token });
 * const providers = await client.listAuthorizationProviders({ resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly getToken: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (value === "." || value === ".." || /[/\\]/.test(value)) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` authorization providers of a service instance. */
  async listAuthorizationProviders(
    params: OperationParams & ListParams,
    options: RequestOptions = {}
  ): Promise<Page<AuthorizationProviderContract>> {
    return this.send<Page<AuthorizationProviderContract>>(
      "GET",
      PROVIDERS,
      this.pathParams(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET` one authorization provider by id. */
  async getAuthorizationProvider(
    params: ProviderParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationProviderContract> {
    return this.send<AuthorizationProviderContract>(
      "GET",
      PROVIDER,
      this.pathParams(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT` (create or update) an authorization provider. */
  async createOrUpdateAuthorizationProvider(
    params: ProviderParams & { body: JsonObject; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationProviderContract> {
    return this.send<AuthorizationProviderContract>(
      "PUT",
      PROVIDER,
      this.pathParams(params),
      {},
      params.body,
      { ...options, ifMatch: params.ifMatch }
    );
  }

  /** `DELETE` an authorization provider. */
  async deleteAuthorizationProvider(
    params: ProviderParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("DELETE", PROVIDER, this.pathParams(params), {}, undefined, {
      ...options,
      ifMatch: params.ifMatch,
    });
  }

  /** `GET` authorizations of one authorization provider. */
  async listAuthorizations(
    params: ProviderParams & ListParams,
    options: RequestOptions = {}
  ): Promise<Page<AuthorizationContract>> {
    return this.send<Page<AuthorizationContract>>(
      "GET",
      AUTHORIZATIONS,
      this.pathParams(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET` one authorization by id. */
  async getAuthorization(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationContract> {
    return this.send<AuthorizationContract>("GET", AUTHORIZATION, this.pathParams(params), {}, undefined, options);
  }

  /** `PUT` (create or update) an authorization. */
  async createOrUpdateAuthorization(
    params: AuthorizationParams & { body: JsonObject; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationContract> {
    return this.send<AuthorizationContract>("PUT", AUTHORIZATION, this.pathParams(params), {}, params.body, {
      ...options,
      ifMatch: params.ifMatch,
    });
  }

  /** `DELETE` an authorization. */
  async deleteAuthorization(
    params: AuthorizationParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("DELETE", AUTHORIZATION, this.pathParams(params), {}, undefined, {
      ...options,
      ifMatch: params.ifMatch,
    });
  }

  /** `POST` to obtain the authorization login links. */
  async postAuthorizationLoginLinks(
    params: AuthorizationParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<AuthorizationLoginResponseContract> {
    return this.send<AuthorizationLoginResponseContract>(
      "POST",
      `${AUTHORIZATION}/getLoginLinks`,
      this.pathParams(params),
      {},
      params.body,
      options
    );
  }

  /** `POST` to confirm a consent code. */
  async confirmConsentCode(
    params: AuthorizationParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>(
      "POST",
      `${AUTHORIZATION}/confirmConsentCode`,
      this.pathParams(params),
      {},
      params.body,
      options
    );
  }

  /** `GET` access policies of one authorization. */
  async listAuthorizationAccessPolicies(
    params: AuthorizationParams & ListParams,
    options: RequestOptions = {}
  ): Promise<Page<AuthorizationAccessPolicyContract>> {
    return this.send<Page<AuthorizationAccessPolicyContract>>(
      "GET",
      ACCESS_POLICIES,
      this.pathParams(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `GET` one authorization access policy by id. */
  async getAuthorizationAccessPolicy(
    params: AccessPolicyParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationAccessPolicyContract> {
    return this.send<AuthorizationAccessPolicyContract>(
      "GET",
      ACCESS_POLICY,
      this.pathParams(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT` (create or update) an authorization access policy. */
  async createOrUpdateAuthorizationAccessPolicy(
    params: AccessPolicyParams & { body: JsonObject; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationAccessPolicyContract> {
    return this.send<AuthorizationAccessPolicyContract>(
      "PUT",
      ACCESS_POLICY,
      this.pathParams(params),
      {},
      params.body,
      { ...options, ifMatch: params.ifMatch }
    );
  }

  /** `DELETE` an authorization access policy. */
  async deleteAuthorizationAccessPolicy(
    params: AccessPolicyParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("DELETE", ACCESS_POLICY, this.pathParams(params), {}, undefined, {
      ...options,
      ifMatch: params.ifMatch,
    });
  }

  private pathParams(params: {
    subscriptionId?: string;
    resourceGroupName: string;
    serviceName: string;
    authorizationProviderId?: string;
    authorizationId?: string;
    authorizationAccessPolicyId?: string;
  }): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      authorizationProviderId: params.authorizationProviderId,
      authorizationId: params.authorizationId,
      authorizationAccessPolicyId: params.authorizationAccessPolicyId,
    };
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions & { ifMatch?: string }
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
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
        if (this.getToken) {
          const token = await this.getToken();
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }

        const parsed = parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
