/**
 * Zero-dependency TypeScript SDK for the Google Security Token Service API (v1).
 *
 * The Security Token Service exchanges Google or third-party credentials for a
 * short-lived access token to Google Cloud resources. Built exclusively on Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Default API origin. */
export const DEFAULT_BASE_URL = "https://sts.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Google API "system parameters" accepted by every operation. */
export interface GlobalQueryParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token sent as a query parameter. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Request body for `sts.introspect`. */
export interface IntrospectTokenRequest {
  /** The OAuth 2.0 security token issued by the Security Token Service API. */
  token?: string;
  /** Hint about the token type, e.g. `urn:ietf:params:oauth:token-type:access_token`. */
  tokenTypeHint?: string;
}

/** Response body for `sts.introspect`. */
export interface IntrospectTokenResponse {
  /** Whether the provided access token is currently active. */
  active?: boolean;
  /** Client identifier of the OAuth 2.0 client that requested the token. */
  client_id?: string;
  /** Expiration timestamp in seconds since the Unix epoch (int64 as string). */
  exp?: string;
  /** Issued-at timestamp in seconds since the Unix epoch (int64 as string). */
  iat?: string;
  /** Issuer of the provided token. */
  iss?: string;
  /** Scopes associated with the provided token. */
  scope?: string;
  /** Unique user ID associated with the provided token. */
  sub?: string;
  /** Human readable identifier for the token principal subject. */
  username?: string;
}

/** Request body for `sts.oauthtoken`. */
export interface ExchangeOauthTokenRequest {
  /** Client identifier when the client is not authenticating itself. */
  clientId?: string;
  /** Authorization code issued by the workforce identity federation endpoint. */
  code?: string;
  /** PKCE code verifier generated before the authorization request. */
  codeVerifier?: string;
  /** `authorization_code` or `refresh_token`. */
  grantType?: string;
  /** Redirect URI used in the authorization request. */
  redirectUri?: string;
  /** Refresh token used to obtain a new access token. */
  refreshToken?: string;
  /** Space-delimited, case-sensitive list of requested scopes. */
  scope?: string;
}

/** Response body for `sts.oauthtoken` (RFC 6749 section 5.1). */
export interface ExchangeOauthTokenResponse {
  access_token?: string;
  expires_in?: number;
  id_token?: string;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

/** Request body for `sts.token`. */
export interface ExchangeTokenRequest {
  /** Full resource name of the identity provider. */
  audience?: string;
  /** Must be `urn:ietf:params:oauth:grant-type:token-exchange`. */
  grantType?: string;
  /** Serialized JSON `Options` object (max 4096 characters). */
  options?: string;
  /** Must be `urn:ietf:params:oauth:token-type:access_token`. */
  requestedTokenType?: string;
  /** Space-delimited OAuth 2.0 scopes for the resulting token. */
  scope?: string;
  /** The input token being exchanged. */
  subjectToken?: string;
  /** Type of the token in `subjectToken`. */
  subjectTokenType?: string;
}

/** Response body for `sts.token`. */
export interface ExchangeTokenResponse {
  access_token?: string;
  expires_in?: number;
  issued_token_type?: string;
  token_type?: string;
}

/** A Google CEL expression used by access boundary conditions. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** An access boundary rule: upper bound of IAM permissions on one resource. */
export interface AccessBoundaryRule {
  availabilityCondition?: Expr;
  availablePermissions?: string[];
  availableResource?: string;
}

/** The upper bound of what a principal may access. */
export interface AccessBoundary {
  accessBoundaryRules?: AccessBoundaryRule[];
}

/** Extra STS features beyond standard RFC 8693 token exchange. */
export interface Options {
  accessBoundary?: AccessBoundary;
  audiences?: string[];
  userProject?: string;
}

/** Configuration for {@link StsClient}. */
export interface StsClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Bearer token or a (possibly async) provider invoked per request. */
  token?: string | (() => string | Promise<string>);
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  global?: GlobalQueryParams;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_INTROSPECT: EndpointSpec = { method: "POST", path: "/v1/introspect", operationId: "sts.introspect" };
const EP_OAUTHTOKEN: EndpointSpec = { method: "POST", path: "/v1/oauthtoken", operationId: "sts.oauthtoken" };
const EP_TOKEN: EndpointSpec = { method: "POST", path: "/v1/token", operationId: "sts.token" };

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [EP_INTROSPECT, EP_OAUTHTOKEN, EP_TOKEN];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error: unknown }).error;
    if (typeof error === "string" && error.length > 0) return error;
    if (error && typeof error === "object" && "message" in error) {
      const message = (error as { message: unknown }).message;
      if (typeof message === "string" && message.length > 0) return message;
    }
  }
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return undefined;
}

const GLOBAL_PARAM_NAMES: ReadonlyArray<readonly [keyof GlobalQueryParams, string]> = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

/** Client for the Google Security Token Service API. */
export class StsClient {
  readonly baseUrl: string;
  private readonly config: StsClientConfig;

  constructor(config: StsClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private buildUrl(endpoint: EndpointSpec, global?: GlobalQueryParams): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const url = new URL(`${this.baseUrl}${endpoint.path}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [field, name] of GLOBAL_PARAM_NAMES) {
      const value = global?.[field];
      if (value !== undefined && value !== null) url.searchParams.set(name, String(value));
    }
    return url.toString();
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private async execute<T>(endpoint: EndpointSpec, body: unknown, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.global);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(errorMessage(parsed) ?? `HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /**
   * Gets information about a Google OAuth 2.0 access token issued by the
   * Security Token Service API (`POST /v1/introspect`).
   */
  introspectToken(request: IntrospectTokenRequest = {}, options?: RequestOptions): Promise<IntrospectTokenResponse> {
    return this.execute<IntrospectTokenResponse>(EP_INTROSPECT, request, options);
  }

  /**
   * Exchanges a credential representing the resource owner's authorization for
   * a Google-generated OAuth 2.0 access token, or refreshes one
   * (`POST /v1/oauthtoken`).
   */
  exchangeOauthToken(
    request: ExchangeOauthTokenRequest = {},
    options?: RequestOptions,
  ): Promise<ExchangeOauthTokenResponse> {
    return this.execute<ExchangeOauthTokenResponse>(EP_OAUTHTOKEN, request, options);
  }

  /**
   * Exchanges a credential for a Google OAuth 2.0 access token, asserting an
   * external identity or applying a Credential Access Boundary
   * (`POST /v1/token`). Do not send an `Authorization` header with this call.
   */
  exchangeToken(request: ExchangeTokenRequest = {}, options?: RequestOptions): Promise<ExchangeTokenResponse> {
    return this.execute<ExchangeTokenResponse>(EP_TOKEN, request, options);
  }
}

/** Create an {@link StsClient}. */
export function createClient(config: StsClientConfig = {}): StsClient {
  return new StsClient(config);
}
