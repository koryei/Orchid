/**
 * Zero-dependency TypeScript SDK for ApiManagementClient
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-36`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const SERVER_ONE = `${SERVERS}/{authsid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVERS, operationId: "AuthorizationServer_ListByService" },
  { method: "HEAD", path: SERVER_ONE, operationId: "AuthorizationServer_GetEntityTag" },
  { method: "GET", path: SERVER_ONE, operationId: "AuthorizationServer_Get" },
  { method: "PUT", path: SERVER_ONE, operationId: "AuthorizationServer_CreateOrUpdate" },
  { method: "PATCH", path: SERVER_ONE, operationId: "AuthorizationServer_Update" },
  { method: "DELETE", path: SERVER_ONE, operationId: "AuthorizationServer_Delete" },
  { method: "POST", path: `${SERVER_ONE}/listSecrets`, operationId: "AuthorizationServer_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** A JSON-ish request payload. */
export type JsonObject = Record<string, unknown>;

/** OAuth2 authorization method supported by an authorization server. */
export type AuthorizationMethod = "GET" | "POST";

/** How the client authenticates against the authorization server. */
export type ClientAuthenticationMethod = "Basic" | "Body";

/** Method used to send the bearer token to the API. */
export type BearerTokenSendingMethod = "authorizationHeader" | "query";

/** Grant types supported by the authorization server. */
export type GrantType =
  | "authorizationCode"
  | "implicit"
  | "resourceOwnerPassword"
  | "clientCredentials";

/** One key/value pair appended to the token request body. */
export interface TokenBodyParameterContract {
  readonly name?: string;
  readonly value?: string;
}

/** Properties of an authorization server. */
export interface AuthorizationServerContractProperties {
  readonly description?: string;
  readonly authorizationEndpoint?: string;
  readonly authorizationMethods?: readonly AuthorizationMethod[];
  readonly clientAuthenticationMethod?: readonly ClientAuthenticationMethod[];
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly defaultScope?: string;
  readonly grantTypes?: readonly GrantType[];
  readonly bearerTokenSendingMethods?: readonly BearerTokenSendingMethod[];
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
  readonly supportState?: boolean;
  readonly tokenBodyParameters?: readonly TokenBodyParameterContract[];
  readonly tokenEndpoint?: string;
  readonly url?: string;
  readonly useInApiDocumentation?: boolean;
  readonly useInTestConsole?: boolean;
}

/** External OAuth authorization server settings. */
export interface AuthorizationServerContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: AuthorizationServerContractProperties;
}

/** External OAuth authorization server update settings. */
export interface AuthorizationServerUpdateContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: AuthorizationServerContractProperties;
}

/** Client or resource owner secret details of an authorization server. */
export interface AuthorizationServerSecretsContract {
  readonly clientSecret?: string;
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
}

/** Paged collection of authorization servers. */
export interface AuthorizationServerCollection {
  readonly value?: readonly AuthorizationServerContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for a single authorization server resource. */
export interface AuthServerParams extends ServiceParams {
  readonly authsid: string;
}

/** Paging and filtering for the authorization server listing. */
export interface ListQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Result of a HEAD request carrying the entity tag. */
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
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

  /**
   * `GET .../authorizationServers` — lists a collection of authorization servers
   * defined within a service instance.
   */
  async authorizationServerListByService(
    params: ServiceParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>(
      "GET",
      SERVERS,
      pathOf(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /**
   * `HEAD .../authorizationServers/{authsid}` — gets the entity state (Etag)
   * version of the authorization server specified by its identifier.
   */
  async authorizationServerGetEntityTag(
    params: AuthServerParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", `${SERVER_ONE}`, pathOf(params), {}, options);
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../authorizationServers/{authsid}` — gets the details of the authorization server. */
  async authorizationServerGet(
    params: AuthServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "GET",
      SERVER_ONE,
      pathOf(params),
      {},
      options
    );
  }

  /** `PUT .../authorizationServers/{authsid}` — creates or updates an authorization server. */
  async authorizationServerCreateOrUpdate(
    params: AuthServerParams,
    body: AuthorizationServerContract,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PUT",
      SERVER_ONE,
      pathOf(params),
      {},
      options,
      body
    );
  }

  /** `PATCH .../authorizationServers/{authsid}` — updates the details of an authorization server. */
  async authorizationServerUpdate(
    params: AuthServerParams,
    body: AuthorizationServerUpdateContract,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    return this.request<AuthorizationServerContract>(
      "PATCH",
      SERVER_ONE,
      pathOf(params),
      {},
      options,
      body
    );
  }

  /** `DELETE .../authorizationServers/{authsid}` — deletes a specific authorization server. */
  async authorizationServerDelete(
    params: AuthServerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", SERVER_ONE, pathOf(params), {}, options);
  }

  /** `POST .../authorizationServers/{authsid}/listSecrets` — gets the client secret details. */
  async authorizationServerListSecrets(
    params: AuthServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerSecretsContract> {
    return this.request<AuthorizationServerSecretsContract>(
      "POST",
      `${SERVER_ONE}/listSecrets`,
      pathOf(params),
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
    const response = await this.send(method, pathTemplate, pathParams, query, options, body);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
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

function pathOf(params: ServiceParams & { authsid?: string }): Record<string, PathValue> {
  const out: Record<string, PathValue> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
  if (params.authsid !== undefined) {
    out.authsid = params.authsid;
  }
  return out;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
