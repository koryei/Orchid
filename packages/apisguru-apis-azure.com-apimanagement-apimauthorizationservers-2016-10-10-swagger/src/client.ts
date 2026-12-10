/**
 * Zero-dependency TypeScript SDK for Azure API Management OAuth2
 * authorization servers (`2016-10-10`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path shared by every operation of the specification. */
export const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "AuthorizationServers_ListByService" },
  { method: "DELETE", path: `${SERVICE_PATH}/{authsid}`, operationId: "AuthorizationServers_Delete" },
  { method: "GET", path: `${SERVICE_PATH}/{authsid}`, operationId: "AuthorizationServers_Get" },
  { method: "PATCH", path: `${SERVICE_PATH}/{authsid}`, operationId: "AuthorizationServers_Update" },
  { method: "PUT", path: `${SERVICE_PATH}/{authsid}`, operationId: "AuthorizationServers_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** HTTP verb supported by the authorization endpoint. */
export type MethodContract = "HEAD" | "OPTIONS" | "TRACE" | "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Mechanism used to send the bearer token. */
export type BearerTokenSendingMethodsContract = "authorizationHeader" | "query";

/** Method of authentication supported by the token endpoint. */
export type ClientAuthenticationMethodContract = "Basic" | "Body";

/** Form of an authorization grant. */
export type GrantTypesContract = "authorizationCode" | "implicit" | "resourceOwnerPassword" | "clientCredentials";

/** OAuth acquire token request body parameter. */
export interface TokenBodyParameterContract {
  readonly name: string;
  readonly value: string;
}

/** External OAuth authorization server settings. */
export interface OAuth2AuthorizationServerContract {
  readonly authorizationEndpoint?: string;
  readonly authorizationMethods?: readonly MethodContract[];
  readonly bearerTokenSendingMethods?: readonly BearerTokenSendingMethodsContract[];
  readonly clientAuthenticationMethod?: readonly ClientAuthenticationMethodContract[];
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly clientSecret?: string;
  readonly defaultScope?: string;
  readonly description?: string;
  readonly grantTypes?: readonly GrantTypesContract[];
  readonly id?: string;
  readonly name?: string;
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
  readonly supportState?: boolean;
  readonly tokenBodyParameters?: readonly TokenBodyParameterContract[];
  readonly tokenEndpoint?: string;
}

/** External OAuth authorization server update settings contract. */
export type OAuth2AuthorizationServerUpdateContract = Omit<
  OAuth2AuthorizationServerContract,
  "id" | "clientSecret" | "resourceOwnerPassword" | "resourceOwnerUsername"
> & {
  readonly clientSecret?: string;
  readonly resourceOwnerPassword?: string;
  readonly resourceOwnerUsername?: string;
};

/** Paged OAuth2 Authorization Servers list representation. */
export interface AuthorizationServerCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly OAuth2AuthorizationServerContract[];
}

/** Property-level error field. */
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
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token (static or lazily resolved) sent in the `Authorization` header. */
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

/** Service-scoped path parameters shared by every operation. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters of the single authorization server routes. */
export interface AuthorizationServerParams extends ServiceParams {
  readonly authsid: string;
}

/** OData query options accepted by the list operation. */
export interface ListQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of the list operation. */
export interface ListParams extends ServiceParams {
  readonly query?: ListQuery;
}

/** Parameters of the update operation. */
export interface UpdateParams extends AuthorizationServerParams {
  /** The entity state (Etag) version; `*` applies unconditionally. */
  readonly ifMatch: string;
  readonly body: OAuth2AuthorizationServerUpdateContract;
}

/** Parameters of the create-or-update operation. */
export interface CreateOrUpdateParams extends AuthorizationServerParams {
  readonly body: OAuth2AuthorizationServerContract;
}

/** Parameters of the delete operation. */
export interface DeleteParams extends AuthorizationServerParams {
  /** The entity state (Etag) version; `*` applies unconditionally. */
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;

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

function assertServiceName(serviceName: string): void {
  if (serviceName.length < 1 || serviceName.length > 50 || !SERVICE_NAME_PATTERN.test(serviceName)) {
    throw new Error(`Invalid serviceName: ${serviceName}`);
  }
}

function assertAuthSid(authsid: string): void {
  if (authsid.length > 256 || !/^[^*#&+:<>?]+$/.test(authsid)) {
    throw new Error(`Invalid authsid: ${authsid}`);
  }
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
 * Typed client for Azure API Management authorization servers.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const servers = await client.authorizationServersListByService({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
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

  private serviceParams(params: ServiceParams): Record<string, PathValue> {
    assertServiceName(params.serviceName);
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private serverParams(params: AuthorizationServerParams): Record<string, PathValue> {
    assertAuthSid(params.authsid);
    return { ...this.serviceParams(params), authsid: params.authsid };
  }

  /** `GET .../authorizationServers` — lists a collection of authorization servers. */
  async authorizationServersListByService(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    return this.request<AuthorizationServerCollection>(
      "GET",
      SERVICE_PATH,
      this.serviceParams(params),
      {
        "$filter": params.query?.filter,
        "$top": params.query?.top,
        "$skip": params.query?.skip,
      },
      options
    );
  }

  /** `GET .../authorizationServers/{authsid}` — gets one authorization server. */
  async authorizationServersGet(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<OAuth2AuthorizationServerContract> {
    return this.request<OAuth2AuthorizationServerContract>(
      "GET",
      `${SERVICE_PATH}/{authsid}`,
      this.serverParams(params),
      {},
      options
    );
  }

  /** `PUT .../authorizationServers/{authsid}` — creates or updates an authorization server. */
  async authorizationServersCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<OAuth2AuthorizationServerContract | undefined> {
    return this.request<OAuth2AuthorizationServerContract | undefined>(
      "PUT",
      `${SERVICE_PATH}/{authsid}`,
      this.serverParams(params),
      {},
      options,
      params.body
    );
  }

  /** `PATCH .../authorizationServers/{authsid}` — updates an existing authorization server. */
  async authorizationServersUpdate(
    params: UpdateParams,
    options: RequestOptions = {}
  ): Promise<OAuth2AuthorizationServerContract | undefined> {
    return this.request<OAuth2AuthorizationServerContract | undefined>(
      "PATCH",
      `${SERVICE_PATH}/{authsid}`,
      this.serverParams(params),
      {},
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE .../authorizationServers/{authsid}` — deletes an authorization server. */
  async authorizationServersDelete(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `${SERVICE_PATH}/{authsid}`,
      this.serverParams(params),
      {},
      options,
      undefined,
      { "If-Match": params.ifMatch }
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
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
