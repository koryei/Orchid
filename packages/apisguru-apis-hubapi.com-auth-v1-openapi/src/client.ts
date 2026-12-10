/**
 * Zero-dependency TypeScript SDK for the HubSpot OAuth v1 API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-hubapi.com-auth-v1-openapi.json`.
 */
import type {
  AccessTokenInfoResponse,
  ApiErrorBody,
  RefreshTokenInfoResponse,
  TokenRequest,
  TokenResponseIF,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AuthClient}. */
export interface AuthClientOptions {
  /** API root, defaults to `https://api.hubapi.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link AuthClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values for the `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters, `undefined` values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** Serialisable JSON body. */
  body?: unknown;
  /** Form body sent as `application/x-www-form-urlencoded`. */
  form?: Record<string, string | number | boolean | undefined>;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AuthApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.body = body;
  }

  /** Parsed HubSpot error envelope when the response body matched its shape. */
  asApiErrorBody(): ApiErrorBody | undefined {
    const body = this.body;
    if (body && typeof body === "object" && "category" in body && "message" in body) {
      return body as ApiErrorBody;
    }
    return undefined;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.hubapi.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof AuthApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the HubSpot OAuth v1 API. */
export class AuthClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AuthClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AuthApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.form !== undefined) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(opts.form)) {
        if (value !== undefined) {
          params.set(key, String(value));
        }
      }
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = params.toString();
    } else if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AuthApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- access tokens ------------------------------------------------------

  /** `GET /oauth/v1/access-tokens/{token}` - Introspects an access token. */
  getAccessToken(token: string): Promise<AccessTokenInfoResponse> {
    return this.request<AccessTokenInfoResponse>("GET", "/oauth/v1/access-tokens/{token}", {
      pathParams: { token },
    });
  }

  // ---- refresh tokens -----------------------------------------------------

  /** `GET /oauth/v1/refresh-tokens/{token}` - Introspects a refresh token. */
  getRefreshToken(token: string): Promise<RefreshTokenInfoResponse> {
    return this.request<RefreshTokenInfoResponse>("GET", "/oauth/v1/refresh-tokens/{token}", {
      pathParams: { token },
    });
  }

  /** `DELETE /oauth/v1/refresh-tokens/{token}` - Archives a refresh token. */
  async deleteRefreshToken(token: string): Promise<void> {
    await this.request<void>("DELETE", "/oauth/v1/refresh-tokens/{token}", {
      pathParams: { token },
    });
  }

  // ---- tokens -------------------------------------------------------------

  /** `POST /oauth/v1/token` - Exchanges a code or refresh token for an access token. */
  createToken(body: TokenRequest): Promise<TokenResponseIF> {
    return this.request<TokenResponseIF>("POST", "/oauth/v1/token", {
      form: {
        client_id: body.client_id,
        client_secret: body.client_secret,
        code: body.code,
        grant_type: body.grant_type,
        redirect_uri: body.redirect_uri,
        refresh_token: body.refresh_token,
      },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/oauth/v1/access-tokens/{token}", operationId: "getAccessToken" },
  { method: "DELETE", path: "/oauth/v1/refresh-tokens/{token}", operationId: "deleteRefreshToken" },
  { method: "GET", path: "/oauth/v1/refresh-tokens/{token}", operationId: "getRefreshToken" },
  { method: "POST", path: "/oauth/v1/token", operationId: "createToken" },
];
