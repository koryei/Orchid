/**
 * Zero-dependency TypeScript SDK for the Twilio OAuth API
 * (`apisguru-apis-twilio.com-twilio_oauth_v1-1.53.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/.well-known/openid-configuration", operationId: "FetchOpenidDiscovery" },
  { method: "GET", path: "/v1/certs", operationId: "FetchCerts" },
  { method: "POST", path: "/v1/device/code", operationId: "CreateDeviceCode" },
  { method: "POST", path: "/v1/token", operationId: "CreateToken" },
  { method: "GET", path: "/v1/userinfo", operationId: "FetchUserInfo" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-urlencoded body. */
export type FormValue = string | number | boolean | readonly string[] | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://oauth.twilio.com`. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP Basic authentication. */
  authToken?: string;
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

/** OpenID Connect discovery document returned by `GET /v1/.well-known/openid-configuration`. */
export interface OpenidDiscovery {
  readonly issuer?: string | null;
  readonly authorization_endpoint?: string | null;
  readonly device_authorization_endpoint?: string | null;
  readonly token_endpoint?: string | null;
  readonly userinfo_endpoint?: string | null;
  readonly revocation_endpoint?: string | null;
  readonly jwk_uri?: string | null;
  readonly response_type_supported?: readonly string[] | null;
  readonly subject_type_supported?: readonly string[] | null;
  readonly id_token_signing_alg_values_supported?: readonly string[] | null;
  readonly scopes_supported?: readonly string[] | null;
  readonly claims_supported?: readonly string[] | null;
  readonly url?: string | null;
}

/** Public JWK set returned by `GET /v1/certs`. */
export interface Certs {
  readonly keys?: unknown;
  readonly url?: string | null;
}

/** Device authorization grant payload returned by `POST /v1/device/code`. */
export interface DeviceCode {
  readonly device_code?: string | null;
  readonly user_code?: string | null;
  readonly verification_uri?: string | null;
  readonly verification_uri_complete?: string | null;
  readonly expires_in?: number | null;
  readonly interval?: number | null;
}

/** Token payload returned by `POST /v1/token`. */
export interface Token {
  readonly access_token?: string | null;
  readonly access_token_expires_at?: string | null;
  readonly id_token?: string | null;
  readonly refresh_token?: string | null;
  readonly refresh_token_expires_at?: string | null;
}

/** Consented subject claims returned by `GET /v1/userinfo`. */
export interface UserInfo {
  readonly user_sid?: string | null;
  readonly email?: string | null;
  readonly first_name?: string | null;
  readonly last_name?: string | null;
  readonly friendly_name?: string | null;
  readonly url?: string | null;
}

/** Request body for `POST /v1/device/code`. */
export interface DeviceCodeParams {
  /** 34 character string uniquely identifying the OAuth App. */
  ClientSid: string;
  /** Scopes requested for the authorization request. */
  Scopes: readonly string[];
  /** Intended audiences for the token request. */
  Audiences?: readonly string[];
}

/** Request body for `POST /v1/token`. */
export interface TokenParams {
  /** Grant type representing the resource owner's authorization. */
  GrantType: string;
  /** 34 character string uniquely identifying the OAuth App. */
  ClientSid: string;
  /** Credential for a confidential OAuth App. */
  ClientSecret?: string;
  /** JWT related to the authorization code grant type. */
  Code?: string;
  /** Cryptographically generated PKCE code verifier. */
  CodeVerifier?: string;
  /** JWT related to the device code grant type. */
  DeviceCode?: string;
  /** Id of the device associated with the refresh token. */
  DeviceId?: string;
  /** JWT related to the refresh token grant type. */
  RefreshToken?: string;
}

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://oauth.twilio.com";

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

function encodeForm(form: Record<string, FormValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  return search.toString();
}

function toBase64(value: string): string {
  return globalThis.btoa(value);
}

interface RequestInit2 {
  query?: Record<string, QueryValue>;
  form?: Record<string, FormValue>;
  signal?: AbortSignal;
}

/**
 * Typed client for the Twilio OAuth API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const discovery = await client.fetchOpenidDiscovery();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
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

  /** HTTP Basic authorization header derived from the configured credentials. */
  authHeader(): string | undefined {
    if (this.accountSid === undefined || this.authToken === undefined) {
      return undefined;
    }
    return `Basic ${toBase64(`${this.accountSid}:${this.authToken}`)}`;
  }

  /** `GET /v1/.well-known/openid-configuration` — OpenID Connect discovery document. */
  async fetchOpenidDiscovery(options: RequestOptions = {}): Promise<OpenidDiscovery> {
    return this.request<OpenidDiscovery>("GET", "/v1/.well-known/openid-configuration", { signal: options.signal });
  }

  /** `GET /v1/certs` — public JSON Web Key Set. */
  async fetchCerts(options: RequestOptions = {}): Promise<Certs> {
    return this.request<Certs>("GET", "/v1/certs", { signal: options.signal });
  }

  /** `POST /v1/device/code` — start a device authorization grant. */
  async createDeviceCode(params: DeviceCodeParams, options: RequestOptions = {}): Promise<DeviceCode> {
    return this.request<DeviceCode>("POST", "/v1/device/code", {
      form: {
        ClientSid: params.ClientSid,
        Scopes: params.Scopes,
        Audiences: params.Audiences,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1/token` — exchange an OAuth grant for access/identity/refresh tokens. */
  async createToken(params: TokenParams, options: RequestOptions = {}): Promise<Token> {
    return this.request<Token>("POST", "/v1/token", {
      form: {
        GrantType: params.GrantType,
        ClientSid: params.ClientSid,
        ClientSecret: params.ClientSecret,
        Code: params.Code,
        CodeVerifier: params.CodeVerifier,
        DeviceCode: params.DeviceCode,
        DeviceId: params.DeviceId,
        RefreshToken: params.RefreshToken,
      },
      signal: options.signal,
    });
  }

  /** `GET /v1/userinfo` — consented claims about the logged-in subject. */
  async fetchUserInfo(options: RequestOptions = {}): Promise<UserInfo> {
    return this.request<UserInfo>("GET", "/v1/userinfo", { signal: options.signal });
  }

  private async request<T>(method: string, path: string, init: RequestInit2): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const formBody = init.form ? encodeForm(init.form) : undefined;
    const auth = this.authHeader();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (auth !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        if (formBody !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: formBody,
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
