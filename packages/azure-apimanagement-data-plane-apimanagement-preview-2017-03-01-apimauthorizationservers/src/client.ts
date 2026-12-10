/**
 * Zero-dependency TypeScript SDK for the Azure API Management data-plane
 * "Authorization Servers" API (`Microsoft.ApiManagement` 2017-03-01 preview).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH = "/authorizationServers";
const SERVER_PATH = "/authorizationServers/{authsid}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "AuthorizationServer_List" },
  { method: "GET", path: SERVER_PATH, operationId: "AuthorizationServer_Get" },
  { method: "PUT", path: SERVER_PATH, operationId: "AuthorizationServer_CreateOrUpdate" },
  { method: "PATCH", path: SERVER_PATH, operationId: "AuthorizationServer_Update" },
  { method: "DELETE", path: SERVER_PATH, operationId: "AuthorizationServer_Delete" },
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

/** Form of an authorization grant. */
export type GrantType = "authorizationCode" | "implicit" | "resourceOwnerPassword" | "clientCredentials";

/** OAuth acquire token request body parameter (www-url-form-encoded). */
export interface TokenBodyParameterContract {
  readonly name: string;
  readonly value: string;
}

/** Settings shared by the create/update contracts. */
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

/** External OAuth authorization server settings properties. */
export interface AuthorizationServerContractProperties extends AuthorizationServerContractBaseProperties {
  readonly authorizationEndpoint: string;
  readonly clientId: string;
  readonly clientRegistrationEndpoint: string;
  readonly grantTypes: readonly GrantType[];
  readonly name: string;
}

/** External OAuth authorization server settings. */
export interface AuthorizationServerContract {
  readonly id?: string;
  readonly properties?: AuthorizationServerContractProperties;
}

/** External OAuth authorization server update settings properties. */
export interface AuthorizationServerUpdateContractProperties
  extends AuthorizationServerContractBaseProperties {
  readonly authorizationEndpoint?: string;
  readonly clientId?: string;
  readonly clientRegistrationEndpoint?: string;
  readonly grantTypes?: readonly GrantType[];
  readonly name?: string;
}

/** External OAuth authorization server update settings. */
export interface AuthorizationServerUpdateContract {
  readonly id?: string;
  readonly properties?: AuthorizationServerUpdateContractProperties;
}

/** Paged OAuth2 Authorization Servers list representation. */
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
  /** Management endpoint of the API Management service (OpenAPI `servers` URL). */
  baseUrl?: string;
  /** Default `api-version` query value (default `2017-03-01`). */
  apiVersion?: string;
  /** API key sent in the `Authorization` header (`apim_key` security scheme). */
  apiKey?: string;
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

/** Parameters of the operations addressing a single authorization server. */
export interface AuthorizationServerParams {
  /** Identifier of the authorization server. */
  readonly authsid: string;
}

/** Parameters of the `AuthorizationServer_List` operation. */
export interface ListAuthorizationServersParams {
  /** OData filter supported on `id` and `name`. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `AuthorizationServer_Delete` operation. */
export interface DeleteAuthorizationServerParams extends AuthorizationServerParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  readonly ifMatch: string;
}

/** Parameters of the `AuthorizationServer_Update` operation. */
export interface UpdateAuthorizationServerParams extends AuthorizationServerParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  readonly ifMatch: string;
  /** OAuth2 server settings update parameters. */
  readonly body: AuthorizationServerUpdateContract;
}

/** Parameters of the `AuthorizationServer_CreateOrUpdate` operation. */
export interface CreateOrUpdateAuthorizationServerParams extends AuthorizationServerParams {
  /** Create or update parameters. */
  readonly body: AuthorizationServerContract;
}

/** Raw HTTP envelope returned by {@link OrchidClient.requestEndpoint}. */
export interface HttpResult<T> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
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

const DEFAULT_BASE_URL = "https://apim.example.net";
const DEFAULT_API_VERSION = "2017-03-01";
const AUTHSID_PATTERN = /^[^*#&+:<>?]+$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function authsidSegment(value: string): string {
  const encoded = segment(value, "authsid");
  if (value.length > 256 || !AUTHSID_PATTERN.test(value)) {
    throw new Error(`Invalid authsid: ${value}`);
  }
  return encoded;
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
 * Typed client for the Azure API Management Authorization Servers API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: apimBaseUrl, apiKey: key });
 * const page = await client.listAuthorizationServers({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Concrete path of the authorization server collection. */
  authorizationServersPath(): string {
    return COLLECTION_PATH;
  }

  /** Concrete path of a single authorization server. */
  authorizationServerPath(params: AuthorizationServerParams): string {
    return `${COLLECTION_PATH}/${authsidSegment(params.authsid)}`;
  }

  /** `GET` the authorization server collection. */
  async listAuthorizationServers(
    params: ListAuthorizationServersParams = {},
    options: RequestOptions = {}
  ): Promise<AuthorizationServerCollection> {
    const result = await this.requestEndpoint<AuthorizationServerCollection>(
      "GET",
      this.authorizationServersPath(),
      undefined,
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
    return result.data;
  }

  /** `GET` a single authorization server. */
  async getAuthorizationServer(
    params: AuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    const result = await this.requestEndpoint<AuthorizationServerContract>(
      "GET",
      this.authorizationServerPath(params),
      undefined,
      {},
      options
    );
    return result.data;
  }

  /** `PUT` an authorization server (create or update). */
  async createOrUpdateAuthorizationServer(
    params: CreateOrUpdateAuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationServerContract> {
    const result = await this.requestEndpoint<AuthorizationServerContract>(
      "PUT",
      this.authorizationServerPath(params),
      params.body,
      {},
      options
    );
    return result.data;
  }

  /** `PATCH` an authorization server. */
  async updateAuthorizationServer(
    params: UpdateAuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestEndpoint<undefined>(
      "PATCH",
      this.authorizationServerPath(params),
      params.body,
      {},
      options,
      { "If-Match": sanitizeHeaderValue(params.ifMatch) }
    );
  }

  /** `DELETE` an authorization server. */
  async deleteAuthorizationServer(
    params: DeleteAuthorizationServerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestEndpoint<undefined>(
      "DELETE",
      this.authorizationServerPath(params),
      undefined,
      {},
      options,
      { "If-Match": sanitizeHeaderValue(params.ifMatch) }
    );
  }

  /** Execute any known endpoint and return its raw HTTP envelope. */
  async requestEndpoint<T>(
    method: string,
    path: string,
    body?: unknown,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {},
    extraHeaders: Record<string, string> = {}
  ): Promise<HttpResult<T>> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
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

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parseBody(text, true) as T };
        }
        const parsed = parseBody(text, false);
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
