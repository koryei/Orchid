/**
 * Zero-dependency TypeScript SDK for the Google OAuth2 API
 * (`apisguru-apis-googleapis.com-oauth2-v1-openapi`).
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
  { method: "POST", path: "/oauth2/v1/tokeninfo", operationId: "oauth2.tokeninfo" },
  { method: "GET", path: "/oauth2/v1/userinfo", operationId: "oauth2.userinfo.get" },
  { method: "GET", path: "/userinfo/v2/me", operationId: "oauth2.userinfo.v2.me.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Metadata about the token presented to the tokeninfo endpoint. */
export interface Tokeninfo {
  readonly audience?: string;
  readonly email?: string;
  readonly email_verified?: boolean;
  readonly expires_in?: number;
  readonly issued_at?: number;
  readonly issued_to?: string;
  readonly issuer?: string;
  readonly nonce?: string;
  readonly scope?: string;
  readonly user_id?: string;
  readonly verified_email?: boolean;
}

/** Profile information about the authenticated user. */
export interface Userinfo {
  readonly email?: string;
  readonly family_name?: string;
  readonly gender?: string;
  readonly given_name?: string;
  readonly hd?: string;
  readonly id?: string;
  readonly link?: string;
  readonly locale?: string;
  readonly name?: string;
  readonly picture?: string;
  readonly verified_email?: boolean;
}

/** Parameters shared by every operation of the API. */
export interface CommonParams {
  /** Data format for the response (the API only accepts `json`). */
  alt?: "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated; use `quotaUser` instead. */
  userIp?: string;
}

/** Parameters accepted by {@link OrchidClient.getTokeninfo}. */
export interface TokeninfoParams extends CommonParams {
  /** The oauth2 access token. */
  accessToken?: string;
  /** The ID token. */
  idToken?: string;
}

/** Parameters accepted by {@link OrchidClient.getUserinfo} and {@link OrchidClient.getMe}. */
export type UserinfoParams = CommonParams;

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

const DEFAULT_BASE_URL = "https://www.googleapis.com";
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

/**
 * Flatten the shared Google query parameters plus the token-specific ones
 * into a plain query record (undefined values are dropped when building the URL).
 */
function toQuery(params: TokeninfoParams): Record<string, QueryValue> {
  return {
    alt: params.alt,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    userIp: params.userIp,
    access_token: params.accessToken,
    id_token: params.idToken,
  };
}

/**
 * Typed client for the Google OAuth2 API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const me = await client.getMe();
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

  /** `POST /oauth2/v1/tokeninfo` — metadata about an access or ID token. */
  async getTokeninfo(params: TokeninfoParams = {}, options: RequestOptions = {}): Promise<Tokeninfo> {
    return this.request<Tokeninfo>("POST", "/oauth2/v1/tokeninfo", toQuery(params), options);
  }

  /** `GET /oauth2/v1/userinfo` — profile of the authenticated user. */
  async getUserinfo(params: UserinfoParams = {}, options: RequestOptions = {}): Promise<Userinfo> {
    return this.request<Userinfo>("GET", "/oauth2/v1/userinfo", toQuery(params), options);
  }

  /** `GET /userinfo/v2/me` — profile of the authenticated user (v2). */
  async getMe(params: UserinfoParams = {}, options: RequestOptions = {}): Promise<Userinfo> {
    return this.request<Userinfo>("GET", "/userinfo/v2/me", toQuery(params), options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
