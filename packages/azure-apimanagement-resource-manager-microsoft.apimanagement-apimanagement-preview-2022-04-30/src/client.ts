/**
 * Zero-dependency TypeScript SDK for the Azure API Management authorization
 * server service (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-30`).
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

const AUTHORIZATION_SERVER_BASE = `${SERVICE_BASE}/authorizationServers`;

const AUTHORIZATION_SERVER_ITEM = `${AUTHORIZATION_SERVER_BASE}/{authsid}`;

const AUTHORIZATION_SERVER_SECRETS = `${AUTHORIZATION_SERVER_ITEM}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: AUTHORIZATION_SERVER_BASE, operationId: "AuthorizationServer_ListByService" },
  { method: "HEAD", path: AUTHORIZATION_SERVER_ITEM, operationId: "AuthorizationServer_GetEntityTag" },
  { method: "GET", path: AUTHORIZATION_SERVER_ITEM, operationId: "AuthorizationServer_Get" },
  { method: "PUT", path: AUTHORIZATION_SERVER_ITEM, operationId: "AuthorizationServer_CreateOrUpdate" },
  { method: "PATCH", path: AUTHORIZATION_SERVER_ITEM, operationId: "AuthorizationServer_Update" },
  { method: "DELETE", path: AUTHORIZATION_SERVER_ITEM, operationId: "AuthorizationServer_Delete" },
  { method: "POST", path: AUTHORIZATION_SERVER_SECRETS, operationId: "AuthorizationServer_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Grant type of an OAuth2 authorization server. */
export type GrantType = "authorizationCode" | "implicit" | "resourceOwnerPassword" | "clientCredentials";

/** Bearer authentication parameter names. */
export type BearerTokenSendingMethod = "authorizationHeader" | "query";

/** Client authentication method. */
export type ClientAuthenticationMethod = "Basic" | "Body";

/** OAuth2 authorization server contract. */
export interface AuthorizationServerContract {
  readonly properties?: AuthorizationServerProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Editable properties of an OAuth2 authorization server. */
export interface AuthorizationServerProperties {
  readonly description?: string;
  readonly authorizationEndpoint?: string;
  readonly authorizationMethods?: readonly string[];
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly clientSecret?: string;
  readonly defaultScope?: string;
  readonly grantTypes?: readonly GrantType[];
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
  readonly supportState?: boolean;
  readonly tokenBodyParameters?: readonly { name?: string; value?: string }[];
  readonly tokenEndpoint?: string;
  readonly displayName?: string;
  readonly clientAuthenticationMethod?: readonly ClientAuthenticationMethod[];
  readonly bearerTokenSendingMethods?: readonly BearerTokenSendingMethod[];
}

/** OAuth2 authorization server update contract. */
export interface AuthorizationServerUpdateContract {
  readonly properties?: AuthorizationServerProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Paged collection of authorization servers. */
export interface AuthorizationServerCollection {
  readonly value?: readonly AuthorizationServerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Client secrets of an authorization server. */
export interface AuthorizationServerSecretsContract {
  readonly clientSecret?: string;
  readonly resourceOwnerUsername?: string;
  readonly resourceOwnerPassword?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters addressing a single authorization server. */
export interface AuthorizationServerParams extends ServiceParams {
  authsid: string;
}

/** Parameters of the authorization server listing. */
export interface ListAuthorizationServersParams extends ServiceParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Conditional-header options supported by the mutation operations. */
export interface ETagOptions {
  /** `If-Match` header value (`*` accepts any current entity state). */
  ifMatch?: string;
}

/** Response envelope of operations that expose an `ETag` header. */
export interface EntityResponse<T> {
  readonly etag: string | null;
  readonly body: T;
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

function itemPathParams(params: AuthorizationServerParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
    authsid: params.authsid,
  };
}

/**
 * Typed client for the Azure API Management authorization server service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const servers = await client.authorizationServerListByService({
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

  /** `GET .../service/{serviceName}/authorizationServers` — lists authorization servers. */
  async authorizationServerListByService(
    params: ListAuthorizationServersParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>(
      "GET",
      AUTHORIZATION_SERVER_BASE,
      servicePathParams(params),
      { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      options
    );
  }

  /** `HEAD .../authorizationServers/{authsid}` — reads the current entity tag. */
  async authorizationServerGetEntityTag(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<EntityResponse<undefined>> {
    const response = await this.send("HEAD", AUTHORIZATION_SERVER_ITEM, itemPathParams(params), {}, options);
    return { etag: response.headers.get("etag"), body: undefined };
  }

  /** `GET .../authorizationServers/{authsid}` — gets one authorization server. */
  async authorizationServerGet(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<EntityResponse<AuthorizationServerContract>> {
    const response = await this.send("GET", AUTHORIZATION_SERVER_ITEM, itemPathParams(params), {}, options);
    return {
      etag: response.headers.get("etag"),
      body: (await this.read(response)) as AuthorizationServerContract,
    };
  }

  /** `PUT .../authorizationServers/{authsid}` — creates or updates an authorization server. */
  async authorizationServerCreateOrUpdate(
    params: AuthorizationServerParams,
    body: AuthorizationServerContract,
    extra: ETagOptions & RequestOptions = {}
  ): Promise<EntityResponse<AuthorizationServerContract>> {
    const response = await this.send("PUT", AUTHORIZATION_SERVER_ITEM, itemPathParams(params), {}, extra, body);
    return {
      etag: response.headers.get("etag"),
      body: (await this.read(response)) as AuthorizationServerContract,
    };
  }

  /** `PATCH .../authorizationServers/{authsid}` — updates an authorization server. */
  async authorizationServerUpdate(
    params: AuthorizationServerParams,
    body: AuthorizationServerUpdateContract,
    extra: ETagOptions & RequestOptions = {}
  ): Promise<EntityResponse<AuthorizationServerContract>> {
    const response = await this.send("PATCH", AUTHORIZATION_SERVER_ITEM, itemPathParams(params), {}, extra, body);
    return {
      etag: response.headers.get("etag"),
      body: (await this.read(response)) as AuthorizationServerContract,
    };
  }

  /** `DELETE .../authorizationServers/{authsid}` — deletes an authorization server. */
  async authorizationServerDelete(
    params: AuthorizationServerParams,
    extra: ETagOptions & RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", AUTHORIZATION_SERVER_ITEM, itemPathParams(params), {}, extra);
  }

  /** `POST .../authorizationServers/{authsid}/listSecrets` — gets the client secret details. */
  async authorizationServerListSecrets(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<EntityResponse<AuthorizationServerSecretsContract>> {
    const response = await this.send("POST", AUTHORIZATION_SERVER_SECRETS, itemPathParams(params), {}, options);
    return {
      etag: response.headers.get("etag"),
      body: (await this.read(response)) as AuthorizationServerSecretsContract,
    };
  }

  private async read(response: Response): Promise<unknown> {
    const text = await response.text();
    return parseBody(text, true, response.status);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: ETagOptions & RequestOptions,
    body?: unknown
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, options);
    return (await this.read(response)) as T;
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
