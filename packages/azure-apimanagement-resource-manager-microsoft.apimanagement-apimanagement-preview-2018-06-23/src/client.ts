/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * AuthorizationServers API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-23`).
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
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
    operationId: "AuthorizationServer_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verbs supported by the authorization endpoint. */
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

/** Authentication method supported by the token endpoint. */
export type ClientAuthenticationMethod = "Basic" | "Body";

/** Form of an authorization grant. */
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

/** External OAuth authorization server update settings contract. */
export interface AuthorizationServerUpdateContractProperties {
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

/** External OAuth authorization server settings properties. */
export interface AuthorizationServerContractProperties
  extends AuthorizationServerUpdateContractProperties {
  readonly authorizationEndpoint?: string;
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly displayName?: string;
  readonly grantTypes?: readonly GrantType[];
}

/** External OAuth authorization server settings contract. */
export interface AuthorizationServerContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AuthorizationServerContractProperties;
}

/** External OAuth authorization server update settings contract. */
export interface AuthorizationServerUpdateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AuthorizationServerUpdateContractProperties;
}

/** Paged OAuth2 authorization servers list representation. */
export interface AuthorizationServerCollection {
  readonly value?: readonly AuthorizationServerContract[];
  readonly nextLink?: string;
  readonly count?: number;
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

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Normalized result for operations with no JSON payload. */
export interface OperationResult {
  readonly status: number;
  readonly etag: string | null;
}

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.authorizationServerListByService}. */
export interface ListByServiceParams extends ServicePathParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters accepted by operations addressing a single authorization server. */
export interface AuthorizationServerParams extends ServicePathParams {
  /** Identifier of the authorization server. */
  authsid: string;
  /** ETag of the entity, required for delete and update. */
  ifMatch?: string;
}

/** Parameters accepted by {@link OrchidClient.authorizationServerUpdate}. */
export interface UpdateAuthorizationServerParams extends AuthorizationServerParams {
  /** ETag of the entity. */
  ifMatch: string;
  /** OAuth2 Server settings update parameters. */
  body: AuthorizationServerUpdateContract;
}

/** Parameters accepted by {@link OrchidClient.authorizationServerCreateOrUpdate}. */
export interface CreateOrUpdateAuthorizationServerParams extends AuthorizationServerParams {
  /** Create or update parameters. */
  body: AuthorizationServerContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const SERVERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_PATH = `${SERVERS_PATH}/{authsid}`;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

interface RequestInput {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management AuthorizationServers API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.authorizationServerListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  private serviceValues(params: ServicePathParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private serverValues(params: AuthorizationServerParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      authsid: params.authsid,
    };
  }

  /**
   * `GET .../authorizationServers` (`AuthorizationServer_ListByService`) —
   * lists a collection of authorization servers defined within a service
   * instance.
   */
  async authorizationServerListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>({
      method: "GET",
      path: this.resolvePath(SERVERS_PATH, this.serviceValues(params)),
      query: {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options,
    });
  }

  /**
   * `HEAD .../authorizationServers/{authsid}`
   * (`AuthorizationServer_GetEntityTag`) — gets the entity state (Etag)
   * version of the authorization server specified by its identifier.
   */
  async authorizationServerGetEntityTag(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(SERVER_PATH, this.serverValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /**
   * `GET .../authorizationServers/{authsid}` (`AuthorizationServer_Get`) —
   * gets the details of the authorization server specified by its identifier.
   */
  async authorizationServerGet(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>({
      method: "GET",
      path: this.resolvePath(SERVER_PATH, this.serverValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /**
   * `PUT .../authorizationServers/{authsid}`
   * (`AuthorizationServer_CreateOrUpdate`) — creates a new authorization
   * server or updates an existing authorization server.
   */
  async authorizationServerCreateOrUpdate(
    params: CreateOrUpdateAuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.request<AuthorizationServerContract>({
      method: "PUT",
      path: this.resolvePath(SERVER_PATH, this.serverValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers,
      body: params.body,
      options,
    });
  }

  /**
   * `PATCH .../authorizationServers/{authsid}`
   * (`AuthorizationServer_Update`) — updates the details of the
   * authorization server specified by its identifier.
   */
  async authorizationServerUpdate(
    params: UpdateAuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "PATCH",
      path: this.resolvePath(SERVER_PATH, this.serverValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      options,
    });
  }

  /**
   * `DELETE .../authorizationServers/{authsid}`
   * (`AuthorizationServer_Delete`) — deletes a specific authorization server
   * instance.
   */
  async authorizationServerDelete(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    if (params.ifMatch === undefined) {
      throw new Error("If-Match header is required for authorizationServerDelete");
    }
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(SERVER_PATH, this.serverValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  private async request<T>(input: RequestInput): Promise<T> {
    const url = this.buildUrl(input.path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, {
          method: input.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          const payload =
            parsed === undefined
              ? { status: response.status, etag: response.headers.get("ETag") }
              : parsed;
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${input.method} ${input.path}`,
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
        input.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${input.path}`);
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
