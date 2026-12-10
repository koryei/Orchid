/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * "Authorization Servers" resource provider
 * (`apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2019-12-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers",
    operationId: "AuthorizationServer_ListByService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}/listSecrets",
    operationId: "AuthorizationServer_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** HTTP verbs supported by an authorization endpoint. */
export type AuthorizationMethod = "HEAD" | "OPTIONS" | "TRACE" | "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Mechanism used to pass the access token to the API. */
export type BearerTokenSendingMethod = "authorizationHeader" | "query";

/** Authentication method supported by the token endpoint. */
export type ClientAuthenticationMethod = "Basic" | "Body";

/** Grant type used by the client to request an access token. */
export type GrantType = "authorizationCode" | "implicit" | "resourceOwnerPassword" | "clientCredentials";

/** Token endpoint body parameter (www-url-form-encoded). */
export interface TokenBodyParameterContract {
  readonly name: string;
  readonly value: string;
}

/** External OAuth authorization server update settings contract. */
export interface AuthorizationServerUpdateContractProperties {
  readonly authorizationMethods?: readonly AuthorizationMethod[];
  readonly bearerTokenSendingMethods?: readonly BearerTokenSendingMethod[];
  readonly clientAuthenticationMethod?: readonly ClientAuthenticationMethod[];
  readonly defaultScope?: string;
  readonly description?: string;
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
  readonly supportState?: boolean;
  readonly tokenBodyParameters?: readonly TokenBodyParameterContract[];
  readonly tokenEndpoint?: string;
}

/** External OAuth authorization server settings properties. */
export interface AuthorizationServerContractProperties extends AuthorizationServerUpdateContractProperties {
  readonly authorizationEndpoint?: string;
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly clientSecret?: string;
  readonly displayName?: string;
  readonly grantTypes?: readonly GrantType[];
}

/** The Resource definition shared by Azure resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** External OAuth authorization server settings. */
export interface AuthorizationServerContract extends Resource {
  readonly properties?: AuthorizationServerContractProperties;
}

/** Paged OAuth2 Authorization Servers list representation. */
export interface AuthorizationServerCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationServerContract[];
}

/** Client or app secret used in IdentityProviders, Aad, OpenID or OAuth. */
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
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Path parameters shared by every operation. */
export interface ScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Path parameters addressing one authorization server. */
export interface AuthsidParams extends ScopeParams {
  /** Identifier of the authorization server. */
  authsid: string;
}

/** Parameters for the AuthorizationServer list operation. */
export interface ListByServiceParams extends ScopeParams {
  /** OData filter over name and displayName. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters for the AuthorizationServer delete operation. */
export interface DeleteParams extends AuthsidParams {
  /** ETag of the entity, or `*` for an unconditional delete. */
  ifMatch: string;
}

/** Parameters for the AuthorizationServer update operation. */
export interface UpdateParams extends AuthsidParams {
  /** ETag of the entity, or `*` for an unconditional update. */
  ifMatch: string;
  /** OAuth2 server settings update parameters. */
  body: AuthorizationServerContract;
}

/** Parameters for the AuthorizationServer create-or-update operation. */
export interface CreateOrUpdateParams extends AuthsidParams {
  /** ETag of the entity; required when updating, omitted when creating. */
  ifMatch?: string;
  /** Create or update parameters. */
  body: AuthorizationServerContract;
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
const SERVERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVERS_PATH}/{authsid}`;
const SECRETS_PATH = `${SERVER_PATH}/listSecrets`;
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
 * Typed client for the Azure API Management Authorization Servers provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.authorizationServerListByService({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../authorizationServers` - lists the authorization servers of a service instance. */
  async authorizationServerListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>(
      "GET",
      SERVERS_PATH,
      this.scope(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../authorizationServers/{authsid}` - deletes an authorization server instance. */
  async authorizationServerDelete(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      SERVER_PATH,
      this.server(params),
      {},
      { "If-Match": params.ifMatch },
      undefined,
      options
    );
  }

  /** `GET .../authorizationServers/{authsid}` - gets an authorization server by identifier. */
  async authorizationServerGet(
    params: AuthsidParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "GET",
      SERVER_PATH,
      this.server(params),
      {},
      {},
      undefined,
      options
    );
  }

  /** `HEAD .../authorizationServers/{authsid}` - returns the entity ETag in the response headers. */
  async authorizationServerGetEntityTag(params: AuthsidParams, options: RequestOptions = {}): Promise<Headers> {
    const response = await this.send(SERVER_PATH, this.server(params), {}, {}, undefined, options, "HEAD");
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        `HTTP ${response.status} for HEAD ${SERVER_PATH}`,
        response.status,
        parseBody(text, false, response.status)
      );
    }
    return response.headers;
  }

  /** `PATCH .../authorizationServers/{authsid}` - updates an authorization server. */
  async authorizationServerUpdate(params: UpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      SERVER_PATH,
      this.server(params),
      {},
      { "If-Match": params.ifMatch },
      params.body,
      options
    );
  }

  /** `PUT .../authorizationServers/{authsid}` - creates or updates an authorization server. */
  async authorizationServerCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract | undefined> {
    return this.request<AuthorizationServerContract | undefined>(
      "PUT",
      SERVER_PATH,
      this.server(params),
      {},
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      params.body,
      options
    );
  }

  /** `POST .../authorizationServers/{authsid}/listSecrets` - gets the client secret details. */
  async authorizationServerListSecrets(
    params: AuthsidParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>(
      "POST",
      SECRETS_PATH,
      this.server(params),
      {},
      {},
      undefined,
      options
    );
  }

  private scope(params: ScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private server(params: AuthsidParams): Record<string, PathValue> {
    return { ...this.scope(params), authsid: params.authsid };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string>,
    body: unknown,
    options: RequestOptions,
    method: string
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
      const token = await this.resolveToken();
      if (token) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }
      return await this.fetchFn(url, init);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response = await this.send(pathTemplate, pathParams, query, extraHeaders, body, options, method);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
