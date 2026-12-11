/**
 * Single-flight OAuth 2.0 token refresh for the Postmark server API.
 *
 * Concurrent callers share one in-flight refresh request (no stampede), the
 * cached token is reused until it expires, `429`/`502`/`503`/`504` responses are
 * retried with `Retry-After` backoff, and every attempt is bounded by an
 * `AbortController` timeout. Token material never appears in an error message.
 */
import type { FetchLike } from "./client";
import { redact } from "./guards";

/** Options accepted by {@link OAuthTokenProvider}. */
export interface TokenProviderOptions {
  /** Fetch implementation used for the token endpoint. */
  fetch: FetchLike;
  /** Absolute token endpoint URL (http or https only). */
  tokenUrl: string;
  /** OAuth client identifier. */
  clientId: string;
  /** OAuth client secret. */
  clientSecret: string;
  /** Initial refresh token. */
  refreshToken: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Token set returned by the token endpoint. */
export interface TokenSet {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresIn: number;
  readonly tokenType: string;
}

/** Options of {@link OAuthTokenProvider.getToken}. */
export interface GetTokenOptions {
  /** Ignore the cached token and refresh (still single-flight). */
  forceRefresh?: boolean;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error raised for failed token refreshes. */
export class OAuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "OAuthError";
    this.status = status;
  }
}

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryAfterMs(headers: Headers, attempt: number, baseDelayMs: number): number {
  const raw = headers.get("Retry-After");
  const seconds = Number(raw ?? "0");
  if (raw !== null && Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/** Thread-safe single-flight OAuth token provider. */
export class OAuthTokenProvider {
  private readonly options: TokenProviderOptions;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private tokens: TokenSet | null = null;
  private expiresAt = 0;
  private inflight: Promise<TokenSet> | null = null;
  private refreshToken: string;

  constructor(options: TokenProviderOptions) {
    const endpoint = new URL(options.tokenUrl);
    if (endpoint.protocol !== "https:" && endpoint.protocol !== "http:") {
      throw new OAuthError(`Unsupported token endpoint protocol: ${endpoint.protocol}`, 0);
    }
    this.options = options;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.refreshToken = options.refreshToken;
  }

  /** Currently cached access token, if any. */
  get accessToken(): string | undefined {
    return this.tokens?.accessToken ?? undefined;
  }

  /** Current refresh token (rotated when the server returns a new one). */
  get currentRefreshToken(): string {
    return this.refreshToken;
  }

  /** Whether the cached token is still valid. */
  get cached(): boolean {
    return this.tokens !== null && Date.now() < this.expiresAt;
  }

  /** Credentials that must never appear in an error message. */
  private secrets(): string[] {
    const list = [this.options.clientSecret, this.refreshToken];
    if (this.tokens !== null) {
      list.push(this.tokens.accessToken);
    }
    return list;
  }

  /**
   * Return a valid token, refreshing at most once for concurrent callers.
   */
  async getToken(options: GetTokenOptions = {}): Promise<TokenSet> {
    if (!options.forceRefresh && this.cached && this.tokens !== null) {
      return this.tokens;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.refresh(this.refreshToken, options.signal).finally(() => {
      this.inflight = null;
    });
    this.inflight = pending;
    return pending;
  }

  private async refresh(refreshToken: string, signal?: AbortSignal): Promise<TokenSet> {
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: this.options.clientId,
      client_secret: this.options.clientSecret,
    }).toString();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.options.fetch(this.options.tokenUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryAfterMs(response.headers, attempt, this.baseDelayMs));
          continue;
        }
        if (!response.ok) {
          throw new OAuthError(`Token endpoint responded ${response.status}`, response.status);
        }
        return this.store(text);
      } catch (error) {
        if (error instanceof OAuthError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (signal?.aborted) {
          throw new OAuthError("Token refresh aborted", 0);
        }
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
    throw new OAuthError("Token refresh exhausted retries", 0);
  }

  /** Rebuild a transport error without any credential in its message. */
  private redactError(error: unknown): OAuthError {
    const raw = error instanceof Error ? error.message : "Token refresh failed";
    return new OAuthError(redact(raw, this.secrets()), 0);
  }

  private store(text: string): TokenSet {
    let parsed: unknown;
    try {
      parsed = text.length === 0 ? null : JSON.parse(text);
    } catch {
      throw new OAuthError("Malformed JSON token response", 200);
    }
    if (parsed === null || typeof parsed !== "object") {
      throw new OAuthError("Empty token response", 200);
    }
    const record = parsed as Record<string, unknown>;
    const accessToken = record["access_token"];
    if (typeof accessToken !== "string" || accessToken.length === 0) {
      throw new OAuthError("Token response missing access_token", 200);
    }
    const expiresInRaw = record["expires_in"];
    const expiresIn = typeof expiresInRaw === "number" && Number.isFinite(expiresInRaw) ? expiresInRaw : 300;
    const refreshTokenRaw = record["refresh_token"];
    if (typeof refreshTokenRaw === "string" && refreshTokenRaw.length > 0) {
      this.refreshToken = refreshTokenRaw;
    }
    const tokenTypeRaw = record["token_type"];
    const tokens: TokenSet = {
      accessToken,
      refreshToken: this.refreshToken,
      expiresIn,
      tokenType: typeof tokenTypeRaw === "string" ? tokenTypeRaw : "Bearer",
    };
    this.tokens = tokens;
    this.expiresAt = Date.now() + expiresIn * 1000;
    return tokens;
  }
}
