/**
 * Request plumbing shared by the SoundCloud SDK: same-origin URL building with
 * SSRF and traversal guards, the retrying JSON request loop, and the
 * single-flight OAuth2 token refresher.
 */
import {
  ApiError,
  RETRYABLE_STATUS,
  appendQuery,
  assertSafePathValue,
  isDangerousKey,
  parseBody,
  redact,
  retryDelay,
  sanitizeHeaderValue,
  sleep,
} from "./transport";
import type {
  ClientOptions,
  FetchLike,
  OAuthToken,
  OAuthTokenRequest,
  QueryValue,
  RequestOptions,
} from "./types";

/** Root of the SoundCloud API, as declared by the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://api.soundcloud.com";

/** Everything the request loop needs from a client instance. */
export interface SoundcloudConfig {
  readonly baseUrl: string;
  readonly clientId?: string | undefined;
  readonly token?: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;
}

/** Normalises constructor options into a transport configuration. */
export function configOf(options: ClientOptions = {}): SoundcloudConfig {
  return {
    baseUrl: options.baseUrl ?? DEFAULT_BASE_URL,
    clientId: options.clientId,
    token: options.token,
    headers: options.headers ?? {},
    timeoutMs: options.timeoutMs ?? 15_000,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 50,
    fetchFn: options.fetch ?? ((input, init) => globalThis.fetch(input, init)),
  };
}

/**
 * Build a same-origin URL for a known endpoint path.
 *
 * Pins the origin of `baseUrl`, allows only http(s), rejects embedded
 * credentials and paths that escape the API root, and refuses
 * prototype-polluting query keys.
 */
export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Embedded credentials are not allowed in URLs");
  }
  let root = "/";
  for (const segment of new URL(base).pathname.split("/")) {
    if (segment === "") continue;
    root = `${root}${segment}/`;
  }
  if (!url.pathname.startsWith(root)) {
    throw new Error("URL path escaped the API root (path traversal blocked)");
  }
  appendQuery(url, query ?? {});
  return url;
}

/** Interpolate `{name}` path template parameters with validated URL encoding. */
export function fill(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return assertSafePathValue(name, String(value));
  });
}

/** Path parameter names of a template, in declaration order. */
export function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** How the MCP layer turns one flat tool input into an HTTP body. */
export type BodyKind = "json" | "form" | "urlencoded";

/** Operations whose leftover tool input is sent as a body, not as query. */
export const BODY_KIND: Readonly<Record<string, BodyKind>> = {
  exchangeToken: "urlencoded",
  uploadTrack: "form",
  createPlaylist: "json",
  updatePlaylist: "json",
  updateTrack: "json",
  createTrackComment: "json",
};

/** True when `key` is a prototype-pollution vector (re-exported for callers). */
export function isUnsafeKey(key: string): boolean {
  return isDangerousKey(key);
}

/**
 * Perform one OpenAPI operation with bounded retries.
 *
 * Injects the configured `client_id`, retries 429/502/503/504 and network
 * failures with backoff, and redacts credentials from every error message.
 */
export async function requestSoundcloud<T>(
  cfg: SoundcloudConfig,
  method: string,
  path: string,
  query: Record<string, QueryValue>,
  options: RequestOptions,
  body?: BodyInit,
  contentType?: string
): Promise<T> {
  const finalQuery: Record<string, QueryValue> = { ...query };
  if (cfg.clientId !== undefined && finalQuery.client_id === undefined && path !== "/oauth2/token") {
    finalQuery.client_id = cfg.clientId;
  }
  const url = buildUrl(cfg.baseUrl, path, finalQuery);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(cfg.headers)) {
        if (isDangerousKey(key)) {
          throw new Error(`Unsafe header name: ${key}`);
        }
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (cfg.token !== undefined) {
        headers.set("Authorization", sanitizeHeaderValue(`OAuth ${cfg.token}`));
      }
      if (contentType !== undefined) {
        headers.set("Content-Type", contentType);
      }

      const response = await cfg.fetchFn(url, { method, headers, body, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text, response.ok);

      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < cfg.maxRetries) {
        await sleep(retryDelay(response.headers.get("Retry-After"), attempt, cfg.baseDelayMs));
        continue;
      }
      throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      lastError = error;
      if (attempt < cfg.maxRetries) {
        await sleep(cfg.baseDelayMs * (attempt + 1));
        continue;
      }
      if (error instanceof Error) {
        throw new Error(redact(error.message));
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  if (lastError instanceof Error) {
    throw new Error(redact(lastError.message));
  }
  throw new Error(`Request failed: ${method} ${path}`);
}

/** Anything able to exchange an OAuth2 grant for a token. */
export interface TokenExchange {
  exchangeToken(payload: OAuthTokenRequest): Promise<OAuthToken>;
}

/** Options for {@link TokenRefresher}. */
export interface TokenRefresherOptions {
  /** Treat a cached token as fresh this many milliseconds before it expires (default 0). */
  skewMs?: number;
}

/**
 * Single-flight OAuth2 token refresh coordinator.
 *
 * Concurrent callers that need a token for the same grant share exactly one
 * network round trip, which removes the refresh stampede (and the token leak
 * that follows it) when several in-flight requests observe a 401 at once.
 */
export class TokenRefresher<C extends TokenExchange = TokenExchange> {
  private readonly client: C;
  private readonly skewMs: number;
  private readonly inflight = new Map<string, Promise<OAuthToken>>();
  private current: OAuthToken | undefined;
  private expiresAt = 0;

  constructor(client: C, options: TokenRefresherOptions = {}) {
    this.client = client;
    this.skewMs = options.skewMs ?? 0;
  }

  /** The most recently obtained token, if any. */
  get token(): OAuthToken | undefined {
    return this.current;
  }

  /** Number of refreshes currently in flight (observability). */
  get pending(): number {
    return this.inflight.size;
  }

  /** Grant identity used to de-duplicate concurrent refreshes (secrets excluded). */
  static keyOf(payload: OAuthTokenRequest): string {
    const identity = payload.refresh_token ?? payload.code ?? payload.username ?? payload.client_id;
    return `${payload.grant_type}:${identity}`;
  }

  /** True when a cached token exists and has not expired yet. */
  isFresh(now: number = Date.now()): boolean {
    return this.current !== undefined && now + this.skewMs < this.expiresAt;
  }

  /** Refresh the token, sharing one in-flight request between concurrent callers. */
  refresh(payload: OAuthTokenRequest): Promise<OAuthToken> {
    if (this.isFresh()) {
      const cached = this.current;
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
    }
    const key = TokenRefresher.keyOf(payload);
    const existing = this.inflight.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const pending = this.client.exchangeToken(payload).then(
      (token) => {
        this.current = token;
        this.expiresAt = Date.now() + (token.expires_in ?? 0) * 1000;
        this.inflight.delete(key);
        return token;
      },
      (error: unknown) => {
        this.inflight.delete(key);
        if (error instanceof ApiError) {
          throw error;
        }
        throw error instanceof Error ? new Error(redact(error.message)) : new Error("Token refresh failed");
      }
    );
    this.inflight.set(key, pending);
    return pending;
  }
}
