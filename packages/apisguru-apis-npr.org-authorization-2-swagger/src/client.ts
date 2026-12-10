/**
 * Zero-dependency TypeScript SDK for the NPR Authorization Service
 * (`apisguru-apis-npr.org-authorization-2-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v2/device", operationId: "generateDeviceCode" },
  { method: "POST", path: "/v2/token", operationId: "createToken" },
  { method: "POST", path: "/v2/token/revoke", operationId: "revokeToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single form-encoded field value. */
export type FormValue = string | number | boolean | null | undefined;

/** Body of `POST /v2/device` (`application/x-www-form-urlencoded`). */
export interface DeviceCodeRequest {
  /** The client's ID. */
  client_id: string;
  /** The client's secret key. */
  client_secret: string;
  /** Space-separated scopes requested by the application. */
  scope?: string;
}

/** Device + user codes returned by `POST /v2/device`. */
export interface DeviceCodeData {
  readonly device_code: string;
  readonly user_code: string;
  readonly verification_uri: string;
  readonly expires_in: number;
  readonly interval: number;
}

/** Supported OAuth2 grant types for `POST /v2/token`. */
export type GrantType =
  | "authorization_code"
  | "client_credentials"
  | "device_code"
  | "password"
  | "refresh_token"
  | "anonymous_user"
  | "third_party";

/** Third-party identity providers accepted by the `third_party` grant. */
export type ThirdPartyService = "facebook" | "google" | "microsoft" | "janrain" | "comcast";

/** Token type hint accepted by the token and revocation endpoints. */
export type TokenTypeHint = "access_token" | "refresh_token";

/** Body of `POST /v2/token` (`application/x-www-form-urlencoded`). */
export interface TokenRequest {
  grant_type: GrantType;
  client_id: string;
  client_secret: string;
  code?: string;
  redirect_uri?: string;
  username?: string;
  password?: string;
  service?: ThirdPartyService;
  refresh_token?: string;
  scope?: string;
  token_type_hint?: TokenTypeHint;
}

/** Access token payload returned by `POST /v2/token`. */
export interface AccessTokenData {
  readonly access_token: string;
  readonly token_type: "Bearer" | "MAC";
  readonly expires_in: number;
  readonly refresh_token?: string;
}

/** Body of `POST /v2/token/revoke` (`application/x-www-form-urlencoded`). */
export interface RevokeTokenRequest {
  /** The access token or refresh token to revoke. */
  token: string;
  /** Hint about the submitted token (defaults to `access_token`). */
  token_type_hint?: TokenTypeHint;
}

/** Simple error document returned by most failing calls. */
export interface SimpleError {
  readonly message: string;
  readonly type: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://authorization.api.npr.org";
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

function encodeForm(fields: Record<string, FormValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

/**
 * Typed client for the NPR Authorization Service.
 *
 * @example
 * const client = new OrchidClient();
 * const token = await client.createToken({
 *   grant_type: "client_credentials",
 *   client_id: "my-client",
 *   client_secret: "my-secret",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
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
    return url;
  }

  /** `POST /v2/device` — initiate an OAuth2 login flow for limited input devices. */
  async generateDeviceCode(
    request: DeviceCodeRequest,
    options: RequestOptions = {}
  ): Promise<DeviceCodeData> {
    return this.request<DeviceCodeData>(
      "POST",
      "/v2/device",
      {
        client_id: request.client_id,
        client_secret: request.client_secret,
        scope: request.scope,
      },
      options
    );
  }

  /** `POST /v2/token` — create a new OAuth2 access token. */
  async createToken(request: TokenRequest, options: RequestOptions = {}): Promise<AccessTokenData> {
    return this.request<AccessTokenData>(
      "POST",
      "/v2/token",
      {
        grant_type: request.grant_type,
        client_id: request.client_id,
        client_secret: request.client_secret,
        code: request.code,
        redirect_uri: request.redirect_uri,
        username: request.username,
        password: request.password,
        service: request.service,
        refresh_token: request.refresh_token,
        scope: request.scope,
        token_type_hint: request.token_type_hint,
      },
      options
    );
  }

  /**
   * `POST /v2/token/revoke` — revoke an existing OAuth2 access token.
   *
   * `authorization` must be a `client_credentials` access token of the same
   * client application, formatted as `Bearer <token>`.
   */
  async revokeToken(
    authorization: string,
    request: RevokeTokenRequest,
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request<Record<string, never>>(
      "POST",
      "/v2/token/revoke",
      { token: request.token, token_type_hint: request.token_type_hint },
      options,
      { Authorization: authorization }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    form: Record<string, FormValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = encodeForm(form);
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
        headers.set("Content-Type", "application/x-www-form-urlencoded");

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
