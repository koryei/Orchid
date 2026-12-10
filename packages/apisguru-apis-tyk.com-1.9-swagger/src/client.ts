/**
 * Zero-dependency TypeScript SDK for the Tyk Gateway REST API
 * (`apisguru-apis-tyk.com-1.9-swagger`, v1.9).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/tyk/apis/", operationId: "listApis" },
  { method: "POST", path: "/tyk/apis/", operationId: "createApi" },
  { method: "DELETE", path: "/tyk/apis/{apiID}", operationId: "deleteApi" },
  { method: "GET", path: "/tyk/apis/{apiID}", operationId: "getApi" },
  { method: "PUT", path: "/tyk/apis/{apiID}", operationId: "updateApi" },
  { method: "GET", path: "/tyk/health/", operationId: "getHealth" },
  { method: "GET", path: "/tyk/keys/", operationId: "listKeys" },
  { method: "POST", path: "/tyk/keys/create", operationId: "createKey" },
  { method: "DELETE", path: "/tyk/keys/{keyId}", operationId: "deleteKey" },
  { method: "POST", path: "/tyk/keys/{keyId}", operationId: "addKey" },
  { method: "PUT", path: "/tyk/keys/{keyId}", operationId: "updateKey" },
  { method: "POST", path: "/tyk/oauth/authorize-client/", operationId: "authorizeClient" },
  { method: "POST", path: "/tyk/oauth/clients/create", operationId: "createOAuthClient" },
  { method: "GET", path: "/tyk/oauth/clients/{apiId}", operationId: "listOAuthClients" },
  { method: "DELETE", path: "/tyk/oauth/clients/{apiId}/{clientId}", operationId: "deleteOAuthClient" },
  { method: "DELETE", path: "/tyk/oauth/refresh/{keyId}", operationId: "revokeRefreshToken" },
  { method: "GET", path: "/tyk/reload/", operationId: "reload" },
  { method: "GET", path: "/tyk/reload/group", operationId: "reloadGroup" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload (API definitions, session objects, ...). */
export type JsonObject = Record<string, unknown>;

/** Standard Tyk status envelope returned by mutating endpoints. */
export interface StatusResponse {
  readonly status?: string;
  readonly action?: string;
  readonly key?: string;
  readonly error?: string;
  readonly [extra: string]: unknown;
}

/** Health metrics returned by `GET /tyk/health/`. */
export interface HealthResponse {
  readonly average_requests_per_second?: number;
  readonly average_upstream_latency?: number;
  readonly key_failures_per_second?: number;
  readonly quota_violations_per_second?: number;
  readonly throttle_requests_per_second?: number;
  readonly [extra: string]: unknown;
}

/** Key listing returned by `GET /tyk/keys/`. */
export interface KeyListResponse {
  readonly keys?: readonly string[];
  readonly [extra: string]: unknown;
}

/** OAuth client record. */
export interface OAuthClient {
  readonly client_id?: string;
  readonly redirect_uri?: string;
  readonly secret?: string;
  readonly [extra: string]: unknown;
}

/** OAuth token response returned by `POST /tyk/oauth/authorize-client/`. */
export interface OAuthTokenResponse {
  readonly access_token?: string;
  readonly code?: string;
  readonly expires_in?: number;
  readonly redirect_to?: string;
  readonly token_type?: string;
  readonly [extra: string]: unknown;
}

/** Form payload for `POST /tyk/oauth/authorize-client/`. */
export interface AuthorizeClientParams {
  readonly response_type: string;
  readonly client_id: string;
  readonly redirect_uri: string;
  readonly key_rules: string;
}

/** Body for `POST /tyk/oauth/clients/create`. */
export interface OAuthClientCreateParams {
  readonly api_id?: string;
  readonly redirect_uri?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Gateway root, defaults to the OpenAPI server (`http://tyk.local`). */
  baseUrl?: string;
  /** Gateway shared secret sent as `x-tyk-authorization`. */
  secret?: string;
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

/** Query/body options for key and API management calls. */
export interface KeyRequestOptions extends RequestOptions {
  /** Back-end API ID to target (`api_id` query parameter). */
  apiId?: string;
  /** `1` keeps the live quota counter untouched on create/update. */
  suppressReset?: boolean | number;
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

const DEFAULT_BASE_URL = "http://tyk.local";
const AUTH_HEADER = "x-tyk-authorization";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Tyk Gateway REST API.
 *
 * @example
 * const client = new OrchidClient({ secret: process.env.TYK_SECRET });
 * const apis = await client.listApis();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly secret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.secret = options.secret;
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

  /** `GET /tyk/apis/` — list live API definitions. */
  async listApis(options: RequestOptions = {}): Promise<readonly JsonObject[]> {
    return this.request<readonly JsonObject[]>("GET", "/tyk/apis/", {}, options);
  }

  /** `POST /tyk/apis/` — create an API definition. */
  async createApi(definition: JsonObject, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("POST", "/tyk/apis/", {}, options, definition);
  }

  /** `GET /tyk/apis/{apiID}` — fetch one API definition. */
  async getApi(apiID: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/tyk/apis/${encodeSegment(apiID)}`, {}, options);
  }

  /** `PUT /tyk/apis/{apiID}` — update an API definition. */
  async updateApi(
    apiID: string,
    definition: JsonObject,
    options: RequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "PUT",
      `/tyk/apis/${encodeSegment(apiID)}`,
      {},
      options,
      definition
    );
  }

  /** `DELETE /tyk/apis/{apiID}` — delete an API definition. */
  async deleteApi(apiID: string, options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("DELETE", `/tyk/apis/${encodeSegment(apiID)}`, {}, options);
  }

  /** `GET /tyk/health/` — health metrics for a recorded API. */
  async getHealth(apiId: string, options: RequestOptions = {}): Promise<HealthResponse> {
    return this.request<HealthResponse>("GET", "/tyk/health/", { api_id: apiId }, options);
  }

  /** `GET /tyk/keys/` — list key IDs for a back end. */
  async listKeys(apiId: string, options: RequestOptions = {}): Promise<KeyListResponse> {
    return this.request<KeyListResponse>("GET", "/tyk/keys/", { api_id: apiId }, options);
  }

  /** `POST /tyk/keys/create` — create a key from a session object. */
  async createKey(
    session: JsonObject,
    options: KeyRequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "POST",
      "/tyk/keys/create",
      { suppress_reset: options.suppressReset },
      options,
      session
    );
  }

  /** `POST /tyk/keys/{keyId}` — add a key with a pre-specified ID. */
  async addKey(
    keyId: string,
    session: JsonObject,
    options: RequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "POST",
      `/tyk/keys/${encodeSegment(keyId)}`,
      {},
      options,
      session
    );
  }

  /** `PUT /tyk/keys/{keyId}` — overwrite a key. */
  async updateKey(
    keyId: string,
    session: JsonObject,
    options: KeyRequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "PUT",
      `/tyk/keys/${encodeSegment(keyId)}`,
      { api_id: options.apiId, suppress_reset: options.suppressReset },
      options,
      session
    );
  }

  /** `DELETE /tyk/keys/{keyId}` — destroy a key. */
  async deleteKey(
    keyId: string,
    apiId: string,
    options: RequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "DELETE",
      `/tyk/keys/${encodeSegment(keyId)}`,
      { api_id: apiId },
      options
    );
  }

  /** `POST /tyk/oauth/authorize-client/` — finish the OAuth authorisation flow. */
  async authorizeClient(
    params: AuthorizeClientParams,
    options: RequestOptions = {}
  ): Promise<OAuthTokenResponse> {
    const form = new URLSearchParams({
      response_type: params.response_type,
      client_id: params.client_id,
      redirect_uri: params.redirect_uri,
      key_rules: params.key_rules,
    });
    return this.request<OAuthTokenResponse>(
      "POST",
      "/tyk/oauth/authorize-client/",
      {},
      options,
      form,
      "application/x-www-form-urlencoded"
    );
  }

  /** `POST /tyk/oauth/clients/create` — create an OAuth client. */
  async createOAuthClient(
    params: OAuthClientCreateParams,
    options: RequestOptions = {}
  ): Promise<OAuthClient> {
    return this.request<OAuthClient>("POST", "/tyk/oauth/clients/create", {}, options, params);
  }

  /** `GET /tyk/oauth/clients/{apiId}` — list OAuth clients of a back end. */
  async listOAuthClients(apiId: string, options: RequestOptions = {}): Promise<readonly OAuthClient[]> {
    return this.request<readonly OAuthClient[]>(
      "GET",
      `/tyk/oauth/clients/${encodeSegment(apiId)}`,
      {},
      options
    );
  }

  /** `DELETE /tyk/oauth/clients/{apiId}/{clientId}` — delete an OAuth client. */
  async deleteOAuthClient(
    apiId: string,
    clientId: string,
    options: RequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "DELETE",
      `/tyk/oauth/clients/${encodeSegment(apiId)}/${encodeSegment(clientId)}`,
      {},
      options
    );
  }

  /** `DELETE /tyk/oauth/refresh/{keyId}` — invalidate a refresh token. */
  async revokeRefreshToken(
    keyId: string,
    apiID: string,
    options: RequestOptions = {}
  ): Promise<StatusResponse> {
    return this.request<StatusResponse>(
      "DELETE",
      `/tyk/oauth/refresh/${encodeSegment(keyId)}`,
      { apiID },
      options
    );
  }

  /** `GET /tyk/reload/` — reload the targeted gateway. */
  async reload(options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("GET", "/tyk/reload/", {}, options);
  }

  /** `GET /tyk/reload/group` — reload the cluster via the targeted gateway. */
  async reloadGroup(options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("GET", "/tyk/reload/group", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    contentType = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.secret !== undefined) {
          headers.set(AUTH_HEADER, sanitizeHeaderValue(this.secret));
        }

        let payload: string | undefined;
        if (body instanceof URLSearchParams) {
          payload = body.toString();
          headers.set("Content-Type", contentType);
        } else if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", contentType);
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
