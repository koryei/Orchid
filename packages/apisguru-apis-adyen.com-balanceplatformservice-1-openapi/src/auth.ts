/**
 * OAuth2 client-credentials support for the Adyen Configuration API SDK.
 *
 * The token manager guarantees *single-flight* refresh: no matter how many
 * concurrent SDK calls observe an expired token, exactly one request is sent to
 * the token endpoint and every caller awaits the same in-flight promise.
 *
 * Only Web Standards are used (fetch, Headers, URLSearchParams, AbortController).
 */
import { BalancePlatformClient, type BalancePlatformClientConfig } from "./client";

/** Configuration of the OAuth2 client-credentials flow. */
export interface OAuthConfig {
  /** Absolute URL of the token endpoint. */
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
  scope?: string;
  /** Transport override, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Seconds subtracted from `expires_in` so tokens are refreshed early. */
  skewSeconds?: number;
  /** Timeout of a single token request, in milliseconds. */
  timeoutMs?: number;
}

/** A cached access token together with its absolute expiry timestamp. */
export interface CachedToken {
  readonly accessToken: string;
  readonly tokenType: string;
  readonly expiresAt: number;
}

/** Error raised when the token endpoint fails or answers with garbage. */
export class OAuthTokenError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OAuthTokenError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_EXPIRES_IN_SECONDS = 3600;

function parseTokenPayload(payload: unknown): {
  accessToken: string;
  expiresIn: number;
  tokenType: string;
} {
  if (typeof payload !== "object" || payload === null) {
    throw new OAuthTokenError("Malformed token response", 0, payload);
  }
  const record = payload as Record<string, unknown>;
  const accessToken = record.access_token;
  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new OAuthTokenError("Token response is missing access_token", 0, payload);
  }
  const rawExpires = record.expires_in;
  const expiresIn =
    typeof rawExpires === "number" && Number.isFinite(rawExpires) && rawExpires > 0
      ? rawExpires
      : DEFAULT_EXPIRES_IN_SECONDS;
  const tokenType = typeof record.token_type === "string" ? record.token_type : "Bearer";
  return { accessToken, expiresIn, tokenType };
}

/**
 * Caches an OAuth access token and refreshes it at most once at a time.
 *
 * Concurrent callers of {@link OAuthTokenManager.getCachedToken} share a single
 * in-flight refresh promise, which is what prevents token-endpoint stampedes
 * (and the invalid_grant races that follow them).
 */
export class OAuthTokenManager {
  private readonly config: OAuthConfig;
  private cached: CachedToken | null = null;
  private inFlight: Promise<CachedToken> | null = null;
  private refreshes = 0;

  constructor(config: OAuthConfig) {
    this.config = config;
  }

  /** Number of token requests actually sent over the network. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** The currently cached token, if any. */
  get current(): CachedToken | null {
    return this.cached;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.cached = null;
  }

  /** Returns a valid access token, refreshing it when needed. */
  async getToken(): Promise<string> {
    const token = await this.getCachedToken();
    return token.accessToken;
  }

  /** Returns a valid token record, refreshing it when needed. */
  getCachedToken(): Promise<CachedToken> {
    const cached = this.cached;
    if (cached !== null && Date.now() < cached.expiresAt) {
      return Promise.resolve(cached);
    }
    return this.refresh();
  }

  /** Starts (or joins) a single token refresh. */
  refresh(): Promise<CachedToken> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const pending = this.requestToken();
    this.inFlight = pending;
    const clear = (): void => {
      this.inFlight = null;
    };
    pending.then(clear, clear);
    return pending;
  }

  /** Authorization header value for the cached token. */
  async authorizationHeader(): Promise<string> {
    const token = await this.getCachedToken();
    return `${token.tokenType} ${token.accessToken}`;
  }

  private async requestToken(): Promise<CachedToken> {
    const fetchImpl = this.config.fetch ?? globalThis.fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 10_000);
    const form = new URLSearchParams({ grant_type: "client_credentials" });
    if (this.config.scope !== undefined) {
      form.set("scope", this.config.scope);
    }
    try {
      this.refreshes += 1;
      const response = await fetchImpl(this.config.tokenUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
          Authorization: `Basic ${btoa(`${this.config.clientId}:${this.config.clientSecret}`)}`,
        },
        body: form.toString(),
        signal: controller.signal,
      });
      const text = await response.text();
      let payload: unknown = text;
      if (text.length > 0) {
        try {
          payload = JSON.parse(text) as unknown;
        } catch {
          throw new OAuthTokenError("Token endpoint returned malformed JSON", response.status, text);
        }
      }
      if (!response.ok) {
        throw new OAuthTokenError(
          `Token endpoint responded with HTTP ${response.status}`,
          response.status,
          payload
        );
      }
      const parsed = parseTokenPayload(payload);
      const skew = this.config.skewSeconds ?? 30;
      const lifetimeMs = Math.max(parsed.expiresIn - skew, 0) * 1000;
      const token: CachedToken = {
        accessToken: parsed.accessToken,
        tokenType: parsed.tokenType,
        expiresAt: Date.now() + lifetimeMs,
      };
      this.cached = token;
      return token;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Creates a client whose requests carry an OAuth bearer token, refreshed
 * single-flight whenever it expires.
 */
export function createOAuthClient(
  config: OAuthConfig,
  clientConfig: BalancePlatformClientConfig = {}
): { client: BalancePlatformClient; tokens: OAuthTokenManager } {
  const tokens = new OAuthTokenManager(config);
  const baseFetch = clientConfig.fetch ?? globalThis.fetch;
  const fetchImpl = (async (
    input: Parameters<typeof globalThis.fetch>[0],
    init?: Parameters<typeof globalThis.fetch>[1]
  ): Promise<Response> => {
    const authorization = await tokens.authorizationHeader();
    const headers = new Headers(init?.headers);
    headers.set("Authorization", authorization);
    return baseFetch(input, { ...init, headers });
  }) as typeof globalThis.fetch;
  const client = new BalancePlatformClient({ ...clientConfig, fetch: fetchImpl });
  return { client, tokens };
}
