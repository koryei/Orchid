/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * "Authorization Servers" API
 * (`apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const AUTHORIZATION_SERVERS = `${SERVICE}/authorizationServers`;
const AUTHORIZATION_SERVER = `${AUTHORIZATION_SERVERS}/{authsid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: AUTHORIZATION_SERVERS, operationId: "AuthorizationServer_ListByService" },
  { method: "DELETE", path: AUTHORIZATION_SERVER, operationId: "AuthorizationServer_Delete" },
  { method: "GET", path: AUTHORIZATION_SERVER, operationId: "AuthorizationServer_Get" },
  { method: "HEAD", path: AUTHORIZATION_SERVER, operationId: "AuthorizationServer_GetEntityTag" },
  { method: "PATCH", path: AUTHORIZATION_SERVER, operationId: "AuthorizationServer_Update" },
  { method: "PUT", path: AUTHORIZATION_SERVER, operationId: "AuthorizationServer_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verb supported by the authorization endpoint. */
export type AuthorizationMethod =
  | "HEAD"
  | "OPTIONS"
  | "TRACE"
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE";

/** Mechanism by which the access token is passed to the API. */
export type BearerTokenSendingMethod = "authorizationHeader" | "query";

/** Method of authentication supported by the token endpoint. */
export type ClientAuthenticationMethod = "Basic" | "Body";

/** Form of an authorization grant the client uses to request a token. */
export type GrantType =
  | "authorizationCode"
  | "implicit"
  | "resourceOwnerPassword"
  | "clientCredentials";

/** OAuth acquire token request body parameter (www-url-form-encoded). */
export interface TokenBodyParameterContract {
  readonly name: string;
  readonly value: string;
}

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Base properties of an external OAuth authorization server. */
export interface AuthorizationServerContractBaseProperties {
  readonly authorizationMethods?: readonly AuthorizationMethod[];
  readonly bearerTokenSendingMethods?: readonly BearerTokenSendingMethod[];
  readonly clientAuthenticationMethod?: readonly ClientAuthenticationMethod[];
  readonly clientSecret?: string;
  readonly defaultScope?: string;
  readonly description?: string;
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
  readonly supportState?: boolean;
  readonly tokenBodyParameters?: readonly TokenBodyParameterContract[];
  readonly tokenEndpoint?: string;
}

/** Properties of an external OAuth authorization server. */
export interface AuthorizationServerContractProperties
  extends AuthorizationServerContractBaseProperties {
  readonly authorizationEndpoint?: string;
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly displayName?: string;
  readonly grantTypes?: readonly GrantType[];
}

/** Properties used when updating an external OAuth authorization server. */
export interface AuthorizationServerUpdateContractProperties
  extends AuthorizationServerContractBaseProperties {
  readonly authorizationEndpoint?: string;
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly displayName?: string;
  readonly grantTypes?: readonly GrantType[];
}

/** External OAuth authorization server settings. */
export interface AuthorizationServerContract extends ResourceContract {
  readonly properties?: AuthorizationServerContractProperties;
}

/** External OAuth authorization server update settings contract. */
export interface AuthorizationServerUpdateContract extends ResourceContract {
  readonly properties?: AuthorizationServerUpdateContractProperties;
}

/** Paged OAuth2 authorization servers list representation. */
export interface AuthorizationServerCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationServerContract[];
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

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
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

/** Parameters identifying a single authorization server. */
export interface AuthorizationServerParams extends ServiceParams {
  /** Identifier of the authorization server. */
  readonly authsid: string;
}

/** Parameters of the `AuthorizationServer_ListByService` operation. */
export interface ListAuthorizationServersParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `AuthorizationServer_GetEntityTag` operation. */
export type GetAuthorizationServerEntityTagParams = AuthorizationServerParams;

/** Parameters of the `AuthorizationServer_Delete` operation. */
export interface DeleteAuthorizationServerParams extends AuthorizationServerParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
}

/** Parameters of the `AuthorizationServer_Update` operation. */
export interface UpdateAuthorizationServerParams extends AuthorizationServerParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
  /** OAuth2 server settings update parameters. */
  readonly body: AuthorizationServerUpdateContract;
}

/** Parameters of the `AuthorizationServer_CreateOrUpdate` operation. */
export interface CreateOrUpdateAuthorizationServerParams extends AuthorizationServerParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** Create or update parameters. */
  readonly body: AuthorizationServerContract;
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
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const AUTH_SID_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length < 1 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function authSidSegment(value: string): string {
  if (value.length < 1 || value.length > 80 || !AUTH_SID_PATTERN.test(value)) {
    throw new Error(`Invalid authsid: ${value}`);
  }
  return segment(value, "authsid");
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
 * Typed client for the Azure API Management "Authorization Servers" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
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

  /** Concrete collection path for the given API Management service. */
  authorizationServersPath(params: ServiceParams): string {
    return AUTHORIZATION_SERVERS.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete entity path for the given authorization server. */
  authorizationServerPath(params: AuthorizationServerParams): string {
    return `${this.authorizationServersPath(params)}/${authSidSegment(params.authsid)}`;
  }

  /** `GET .../authorizationServers` */
  async listByService(
    params: ListAuthorizationServersParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>(
      "GET",
      this.authorizationServersPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../authorizationServers/{authsid}` */
  async get(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "GET",
      this.authorizationServerPath(params),
      {},
      options
    );
  }

  /** `HEAD .../authorizationServers/{authsid}` */
  async getEntityTag(
    params: GetAuthorizationServerEntityTagParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("HEAD", this.authorizationServerPath(params), {}, options);
  }

  /** `DELETE .../authorizationServers/{authsid}` */
  async delete(params: DeleteAuthorizationServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.authorizationServerPath(params),
      {},
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../authorizationServers/{authsid}` */
  async update(params: UpdateAuthorizationServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      this.authorizationServerPath(params),
      {},
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../authorizationServers/{authsid}` */
  async createOrUpdate(
    params: CreateOrUpdateAuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PUT",
      this.authorizationServerPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(headerParams)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
