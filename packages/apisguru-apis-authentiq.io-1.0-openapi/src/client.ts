/**
 * Zero-dependency TypeScript SDK for the Authentiq Connect API
 * (`apisguru-apis-authentiq.io-1.0-openapi`).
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
  { method: "GET", path: "/authorize", operationId: "authorize" },
  { method: "GET", path: "/client", operationId: "client" },
  { method: "POST", path: "/client", operationId: "createClient" },
  { method: "DELETE", path: "/client/{client_id}", operationId: "clientClient_id" },
  { method: "GET", path: "/client/{client_id}", operationId: "getClient" },
  { method: "PUT", path: "/client/{client_id}", operationId: "updateClient" },
  { method: "POST", path: "/token", operationId: "token" },
  { method: "GET", path: "/userinfo", operationId: "userInfo" },
  { method: "GET", path: "/{client_id}/iframe", operationId: "authorizeIframe" },
];

/** Default API root taken from the OpenAPI server list. */
export const DEFAULT_BASE_URL = "https://connect.authentiq.io";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OIDC Address structure. */
export interface Address {
  country?: string;
  locality?: string;
  postal_code?: string;
  region?: string;
  street_address?: string;
}

/** Client object registered with Authentiq Connect. */
export interface Client {
  application_type?: string;
  client_id?: string;
  client_name: string;
  client_uri: string;
  contacts?: string[];
  default_max_age?: number;
  default_scopes?: string[];
  grant_types?: string[];
  logo_uri?: string;
  policy_uri?: string;
  redirect_uris?: string[];
  response_types?: string[];
  tos_uri?: string;
}

/** Error Response defined as in Section 5.2 of OAuth 2.0 [RFC6749]. */
export interface OAuth2Error {
  error: string;
  error_description?: string;
}

/** HTTP Problem Detail. */
export interface ProblemDetail {
  detail?: string;
  status: number;
  title?: string;
  type: string;
}

/** Successful token response. */
export interface Token {
  access_token?: string;
  expires_at?: number;
  expires_in?: number;
  id_token?: string;
  refresh_token?: string;
  scope?: string;
  token_type: string;
}

/** OIDC UserInfo structure. */
export interface UserInfo {
  address?: Address;
  "aq:location"?: { address?: Address; latitude?: number; longitude?: number };
  email?: string;
  email_verified?: boolean;
  family_name?: string;
  given_name?: string;
  name?: string;
  phone_number?: string;
  phone_number_verified?: boolean;
  sub: string;
}

/** Parameters accepted by {@link OrchidClient.authorize}. */
export interface AuthorizeParams {
  client_id: string;
  response_type: string;
  scope: string;
  redirect_uri: string;
  state: string;
  response_mode?: string;
  nonce?: string;
  display?: string;
  prompt?: string;
  max_age?: number;
  ui_locales?: string;
}

/** Form payload accepted by {@link OrchidClient.token}. */
export interface TokenParams {
  client_id: string;
  client_secret: string;
  grant_type: string;
  code: string;
  redirect_uri: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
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
 * Typed client for the Authentiq Connect OAuth 2.0 / OpenID Connect API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AUTHENTIQ_TOKEN });
 * const profile = await client.userInfo();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams?: Record<string, string | number>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `GET /authorize` — start a session with Authentiq Connect to authenticate a user. */
  async authorize(params: AuthorizeParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/authorize",
      {
        pathParams: undefined,
        query: {
          client_id: params.client_id,
          response_type: params.response_type,
          scope: params.scope,
          redirect_uri: params.redirect_uri,
          state: params.state,
          response_mode: params.response_mode,
          nonce: params.nonce,
          display: params.display,
          prompt: params.prompt,
          max_age: params.max_age,
          ui_locales: params.ui_locales,
        },
      },
      options
    );
  }

  /** `GET /client` — retrieve a list of clients. */
  async client(options: RequestOptions = {}): Promise<Client[]> {
    return this.request<Client[]>("GET", "/client", {}, options);
  }

  /** `POST /client` — register a new client with this Authentiq Connect provider. */
  async createClient(body: Client, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/client", { body }, options);
  }

  /** `DELETE /client/{client_id}` — delete a previously registered client. */
  async clientClient_id(client_id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/client/{client_id}", { pathParams: { client_id } }, options);
  }

  /** `GET /client/{client_id}` — retrieve the configuration of a registered client. */
  async getClient(client_id: string, options: RequestOptions = {}): Promise<Client> {
    return this.request<Client>("GET", "/client/{client_id}", { pathParams: { client_id } }, options);
  }

  /** `PUT /client/{client_id}` — update the configuration of a registered client. */
  async updateClient(client_id: string, body: Client, options: RequestOptions = {}): Promise<Client> {
    return this.request<Client>("PUT", "/client/{client_id}", { pathParams: { client_id }, body }, options);
  }

  /** `POST /token` — exchange an authorization code for an ID Token or Access Token. */
  async token(params: TokenParams, authorization?: string, options: RequestOptions = {}): Promise<Token> {
    const headers: Record<string, string> = {};
    if (authorization !== undefined) {
      headers.Authorization = authorization;
    }
    const form = new URLSearchParams({
      client_id: params.client_id,
      client_secret: params.client_secret,
      grant_type: params.grant_type,
      code: params.code,
      redirect_uri: params.redirect_uri,
    });
    return this.request<Token>(
      "POST",
      "/token",
      { body: form.toString(), contentType: "application/x-www-form-urlencoded", headers },
      options
    );
  }

  /** `GET /userinfo` — retrieve a user's profile. */
  async userInfo(options: RequestOptions = {}): Promise<UserInfo> {
    return this.request<UserInfo>("GET", "/userinfo", {}, options);
  }

  /** `GET /{client_id}/iframe` — OIDC session management iframe. */
  async authorizeIframe(client_id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{client_id}/iframe", { pathParams: { client_id } }, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    request: {
      pathParams?: Record<string, string | number>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      contentType?: string;
      headers?: Record<string, string>;
    },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, request.pathParams, request.query);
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
        for (const [key, value] of Object.entries(request.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        let bodyText: string | undefined;
        if (request.body !== undefined) {
          headers.set("Content-Type", request.contentType ?? "application/json");
          bodyText = typeof request.body === "string" ? request.body : JSON.stringify(request.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
