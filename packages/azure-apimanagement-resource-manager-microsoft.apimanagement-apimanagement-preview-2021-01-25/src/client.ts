/**
 * Zero-dependency TypeScript SDK for the Azure API Management OAuth2
 * authorization server resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-25`).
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

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Supported OAuth2 grant types. */
export type GrantType =
  | "authorizationCode"
  | "implicit"
  | "resourceOwnerPassword"
  | "clientCredentials";

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** External OAuth authorization server settings (read model). */
export interface AuthorizationServerContractBaseProperties {
  readonly authorizationEndpoint?: string;
  readonly authorizationMethods?: readonly string[];
  readonly bearerTokenSendingMethods?: readonly string[];
  readonly clientAuthenticationMethod?: readonly string[];
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly clientSecret?: string;
  readonly defaultScope?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly grantTypes?: readonly GrantType[];
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
  readonly supportState?: boolean;
  readonly tokenBodyParameters?: readonly TokenBodyParameterContract[];
  readonly tokenEndpoint?: string;
}

/** OAuth2 authorization server contract. */
export interface AuthorizationServerContract extends Resource {
  readonly properties?: AuthorizationServerContractBaseProperties;
}

/** OAuth2 authorization server update contract. */
export interface AuthorizationServerUpdateContract extends Resource {
  readonly properties?: AuthorizationServerContractBaseProperties;
}

/** OAuth2 authorization server secrets contract. */
export interface AuthorizationServerSecretsContract {
  readonly clientSecret?: string;
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
}

/** Paged collection of authorization servers. */
export interface AuthorizationServerCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationServerContract[];
}

/** OAuth2 token body parameter. */
export interface TokenBodyParameterContract {
  readonly name?: string;
  readonly value?: string;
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

/** Optional filters for the authorization server list operation. */
export interface AuthorizationServerListParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters identifying a single authorization server entity. */
export interface AuthorizationServerParams extends ServiceParams {
  readonly authsid: string;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Create-or-update payload for an authorization server. */
export interface AuthorizationServerUpsertParams extends AuthorizationServerParams {
  readonly body: AuthorizationServerContract;
  readonly ifMatch?: string;
}

/** Update payload for an authorization server. */
export interface AuthorizationServerUpdateParams extends AuthorizationServerParams {
  readonly body: AuthorizationServerUpdateContract;
  readonly ifMatch: string;
}

/** Delete payload for an authorization server. */
export interface AuthorizationServerDeleteParams extends AuthorizationServerParams {
  readonly ifMatch: string;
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
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const AUTHORIZATION_SERVERS_PATH = `${SERVICE_BASE}/authorizationServers`;
const AUTHORIZATION_SERVER_PATH = `${AUTHORIZATION_SERVERS_PATH}/{authsid}`;
const AUTHORIZATION_SERVER_SECRETS_PATH = `${AUTHORIZATION_SERVER_PATH}/listSecrets`;

/** One decoded HTTP response with the interesting metadata preserved. */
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

function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Azure API Management OAuth2 authorization server API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const servers = await client.authorizationServerListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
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

  /** `GET .../authorizationServers` — lists a collection of authorization servers. */
  async authorizationServerListByService(
    params: AuthorizationServerListParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    const response = await this.request<AuthorizationServerCollection>(
      "GET",
      AUTHORIZATION_SERVERS_PATH,
      servicePathParams(params),
      optionalQuery({ "$filter": params.filter, "$top": params.top, "$skip": params.skip }),
      options
    );
    return response.data;
  }

  /** `HEAD .../authorizationServers/{authsid}` — gets the entity state (ETag) version. */
  async authorizationServerGetEntityTag(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.request<undefined>(
      "HEAD",
      AUTHORIZATION_SERVER_PATH,
      this.authServerPathParams(params),
      {},
      options
    );
    return { etag: response.etag };
  }

  /** `GET .../authorizationServers/{authsid}` — gets the authorization server details. */
  async authorizationServerGet(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    const response = await this.request<AuthorizationServerContract>(
      "GET",
      AUTHORIZATION_SERVER_PATH,
      this.authServerPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PUT .../authorizationServers/{authsid}` — creates or updates an authorization server. */
  async authorizationServerCreateOrUpdate(
    params: AuthorizationServerUpsertParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    const response = await this.request<AuthorizationServerContract>(
      "PUT",
      AUTHORIZATION_SERVER_PATH,
      this.authServerPathParams(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
    return response.data;
  }

  /** `PATCH .../authorizationServers/{authsid}` — updates an authorization server. */
  async authorizationServerUpdate(
    params: AuthorizationServerUpdateParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    const response = await this.request<AuthorizationServerContract>(
      "PATCH",
      AUTHORIZATION_SERVER_PATH,
      this.authServerPathParams(params),
      {},
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
    return response.data;
  }

  /** `DELETE .../authorizationServers/{authsid}` — deletes an authorization server. */
  async authorizationServerDelete(params: AuthorizationServerDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      AUTHORIZATION_SERVER_PATH,
      this.authServerPathParams(params),
      {},
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `POST .../authorizationServers/{authsid}/listSecrets` — gets the client secret details. */
  async authorizationServerListSecrets(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerSecretsContract> {
    const response = await this.request<AuthorizationServerSecretsContract>(
      "POST",
      AUTHORIZATION_SERVER_SECRETS_PATH,
      this.authServerPathParams(params),
      {},
      options
    );
    return response.data;
  }

  private authServerPathParams(params: AuthorizationServerParams): Record<string, PathValue> {
    return { ...servicePathParams(params), authsid: params.authsid };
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
    extraHeaders: Readonly<Record<string, string>> = {}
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
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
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
