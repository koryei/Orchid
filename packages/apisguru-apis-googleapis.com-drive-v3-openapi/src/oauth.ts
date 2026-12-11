/**
 * OAuth 2.0 refresh-token coordination for the Google Drive SDK.
 *
 * The Google token endpoint is single-use per refresh token: two concurrent
 * refreshes with the same grant invalidate each other. {@link OAuthTokenManager}
 * therefore implements single-flight refresh (one in-flight exchange shared by
 * every waiting caller), a short expiry skew, and failure fan-out that resets
 * the in-flight slot so a later caller can retry.
 */

import { assertSafeHeaderValue } from "./harden";

/** Credentials and endpoint configuration for {@link OAuthTokenManager}. */
export interface OAuthOptions {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly refreshToken: string;
  /** Token endpoint, defaults to the Google OAuth 2.0 endpoint. */
  readonly tokenUrl?: string;
  /** Rejected token endpoint protocols (only http/https are accepted). */
  readonly scope?: string;
  /** Refresh this many milliseconds before the reported expiry (default 30000). */
  readonly expirySkewMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: (input: string, init?: RequestInit) => Promise<Response>;
  /** Per-exchange timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Clock source, injectable for deterministic tests. */
  readonly now?: () => number;
}

/** Error raised when the token endpoint refuses an exchange. */
export class OAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "OAuthError";
    this.status = status;
  }
}

/** The JSON body returned by the Google token endpoint. */
interface TokenPayload {
  access_token?: unknown;
  expires_in?: unknown;
  token_type?: unknown;
}

const DEFAULT_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DEFAULT_SKEW_MS = 30_000;
const DEFAULT_TIMEOUT_MS = 15_000;
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);

function parseTokenPayload(text: string, status: number): { token: string; lifetimeMs: number } {
  let payload: TokenPayload;
  try {
    payload = JSON.parse(text) as TokenPayload;
  } catch {
    throw new OAuthError(`Malformed token response (HTTP ${status})`, status);
  }
  const token = payload.access_token;
  if (typeof token !== "string" || token.length === 0) {
    throw new OAuthError(`Token response missing access_token (HTTP ${status})`, status);
  }
  const expires = Number(payload.expires_in);
  const lifetimeMs = Number.isFinite(expires) && expires > 0 ? expires * 1000 : 3600_000;
  return { token, lifetimeMs };
}

/**
 * Single-flight OAuth 2.0 token manager.
 *
 * `getToken()` returns a cached token while it is valid and joins the current
 * exchange while one is in flight, so N concurrent callers cause exactly one
 * network round trip.
 */
export class OAuthTokenManager {
  private readonly options: OAuthOptions;
  private readonly tokenUrl: string;
  private readonly origin: string;
  private readonly skewMs: number;
  private readonly timeoutMs: number;
  private readonly fetchFn: (input: string, init?: RequestInit) => Promise<Response>;
  private readonly now: () => number;
  private token: string | null = null;
  private expiresAt = 0;
  private inFlight: Promise<string> | null = null;
  private exchangeCount = 0;

  constructor(options: OAuthOptions) {
    this.options = options;
    const rawUrl = options.tokenUrl ?? DEFAULT_TOKEN_URL;
    const parsed = new URL(rawUrl);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      throw new Error(`Unsupported token endpoint protocol: ${parsed.protocol}`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Token endpoint userinfo is not allowed");
    }
    this.tokenUrl = rawUrl;
    this.origin = parsed.origin;
    this.skewMs = options.expirySkewMs ?? DEFAULT_SKEW_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? (() => Date.now());
  }

  /** Number of completed refresh exchanges (observability for tests). */
  get exchanges(): number {
    return this.exchangeCount;
  }

  /** True while an exchange is in flight. */
  get refreshing(): boolean {
    return this.inFlight !== null;
  }

  /** Cached token, or null when absent/expired. */
  peek(): string | null {
    if (this.token === null) {
      return null;
    }
    return this.now() >= this.expiresAt - this.skewMs ? null : this.token;
  }

  /** Drop the cached token (for example after a 401). */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Return a valid access token, refreshing at most once concurrently. */
  async getToken(): Promise<string> {
    const cached = this.peek();
    if (cached !== null) {
      return cached;
    }
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const pending = this.exchange();
    this.inFlight = pending;
    try {
      return await pending;
    } finally {
      if (this.inFlight === pending) {
        this.inFlight = null;
      }
    }
  }

  private async exchange(): Promise<string> {
    const url = new URL(this.tokenUrl);
    if (url.origin !== this.origin) {
      throw new Error("Token endpoint origin mismatch");
    }
    const body = new URLSearchParams({
      client_id: this.options.clientId,
      client_secret: this.options.clientSecret,
      refresh_token: this.options.refreshToken,
      grant_type: "refresh_token",
    }).toString();
    const headers = new Headers();
    headers.set("Content-Type", "application/x-www-form-urlencoded");
    headers.set("Accept", "application/json");
    headers.set("Authorization", assertSafeHeaderValue("Authorization", `Basic ${this.encodeBasic()}`));
    if (this.options.scope !== undefined) {
      headers.set("X-Scope", assertSafeHeaderValue("X-Scope", this.options.scope));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    this.exchangeCount += 1;
    try {
      const response = await this.fetchFn(this.tokenUrl, {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        throw new OAuthError(`Token exchange failed with HTTP ${response.status}`, response.status);
      }
      const parsed = parseTokenPayload(text, response.status);
      this.token = parsed.token;
      this.expiresAt = this.now() + parsed.lifetimeMs;
      return parsed.token;
    } finally {
      clearTimeout(timer);
    }
  }

  private encodeBasic(): string {
    const raw = `${this.options.clientId}:${this.options.clientSecret}`;
    return btoa(raw);
  }
}
