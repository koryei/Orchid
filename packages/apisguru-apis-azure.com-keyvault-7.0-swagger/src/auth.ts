/**
 * OAuth2 client-credentials support for the Key Vault SDK.
 *
 * The provider is deliberately single-flight: however many requests race for a
 * token at the same moment, exactly one refresh call reaches the identity
 * endpoint and every caller awaits the same promise. A failed refresh clears the
 * shared promise so the next caller can try again, and an aborted caller never
 * poisons the cache for the others.
 */
import { ApiError, ValidationError, type FetchLike } from "./client";

/** Options accepted by every token request. */
export interface TokenRequestOptions {
  /** Cancels the refresh when the owning HTTP request is cancelled. */
  signal?: AbortSignal;
  /** Ignore the cached token and fetch a new one (used after a 401). */
  forceRefresh?: boolean;
}

/** Anything that can hand out a bearer token, cached or fresh. */
export interface TokenCredential {
  getToken(options?: TokenRequestOptions): Promise<string>;
}

/** Constructor options for {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  /** Absolute URL of the OAuth2 token endpoint. */
  tokenUrl: string;
  clientId: string;
  clientSecret?: string;
  /** Space separated scopes, defaults to the Key Vault scope. */
  scope?: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Renew this many milliseconds before the advertised expiry (default 60000). */
  expirySkewMs?: number;
  /** Injectable clock, defaults to `Date.now`. */
  now?: () => number;
}

const DEFAULT_SCOPE = "https://vault.azure.net/.default";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 100;
const DEFAULT_EXPIRY_SKEW_MS = 60_000;
const DEFAULT_TTL_MS = 300_000;
const MAX_RETRY_DELAY_MS = 5_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

function retryAfterMs(header: string | null): number {
  const seconds = Number(header ?? "0");
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_DELAY_MS) : 0;
}

interface ParsedToken {
  readonly accessToken: string;
  readonly ttlMs: number;
}

function parseTokenResponse(text: string, status: number): ParsedToken {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError("Malformed token response", status, "[unparsable payload]");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ApiError("Malformed token response", status, parsed);
  }
  const record = parsed as Record<string, unknown>;
  const accessToken = record["access_token"];
  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new ApiError("Token response missing access_token", status, parsed);
  }
  const expiresIn = record["expires_in"];
  const seconds = typeof expiresIn === "number" ? expiresIn : Number(expiresIn);
  const ttlMs = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DEFAULT_TTL_MS;
  return { accessToken, ttlMs };
}

/**
 * Client-credentials token provider with a single-flight refresh.
 *
 * @example
 * const provider = new OAuthTokenProvider({ tokenUrl, clientId, clientSecret });
 * const client = new KeyVaultClient({ baseUrl, fetch: authorizedFetch(fetch, provider) });
 */
export class OAuthTokenProvider implements TokenCredential {
  private readonly tokenUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string | undefined;
  private readonly scope: string;
  private readonly fetchFn: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly expirySkewMs: number;
  private readonly now: () => number;
  private cachedToken: string | undefined;
  private expiresAt = 0;
  private inflight: Promise<string> | undefined;

  constructor(options: OAuthTokenProviderOptions) {
    const target = new URL(options.tokenUrl);
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      throw new ValidationError(`Unsupported token URL protocol: ${target.protocol}`);
    }
    if (target.username.length > 0 || target.password.length > 0) {
      throw new ValidationError("Credentials in token URL blocked");
    }
    if (options.clientId.length === 0) {
      throw new ValidationError("clientId must not be empty");
    }
    this.tokenUrl = target.toString();
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.scope = options.scope ?? DEFAULT_SCOPE;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.expirySkewMs = options.expirySkewMs ?? DEFAULT_EXPIRY_SKEW_MS;
    this.now = options.now ?? ((): number => Date.now());
  }

  /** True when a cached token is present and not yet near expiry. */
  isFresh(): boolean {
    return this.cachedToken !== undefined && this.now() < this.expiresAt;
  }

  /** Cached token when fresh, otherwise the one shared refresh in flight. */
  getToken(options: TokenRequestOptions = {}): Promise<string> {
    if (!options.forceRefresh && this.cachedToken !== undefined && this.now() < this.expiresAt) {
      return Promise.resolve(this.cachedToken);
    }
    if (this.inflight !== undefined) {
      return this.inflight;
    }
    let tracked: Promise<string>;
    tracked = this.refresh(options.signal).finally((): void => {
      if (this.inflight === tracked) {
        this.inflight = undefined;
      }
    });
    this.inflight = tracked;
    return tracked;
  }

  private async refresh(signal?: AbortSignal): Promise<string> {
    const form = new URLSearchParams();
    form.set("grant_type", "client_credentials");
    form.set("client_id", this.clientId);
    form.set("scope", this.scope);
    if (this.clientSecret !== undefined) {
      form.set("client_secret", this.clientSecret);
    }
    let attempt = 0;
    for (;;) {
      if (signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout((): void => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      let response: Response | undefined;
      try {
        response = await this.fetchFn(this.tokenUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body: form.toString(),
          signal: controller.signal,
        });
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          const fromHeader = retryAfterMs(response.headers.get("Retry-After"));
          await sleep(fromHeader > 0 ? fromHeader : Math.min(this.baseDelayMs * attempt, MAX_RETRY_DELAY_MS));
          continue;
        }
        if (!response.ok) {
          throw new ApiError(`Token endpoint returned ${response.status}`, response.status, text);
        }
        const parsed = parseTokenResponse(text, response.status);
        const effective = Math.max(0, parsed.ttlMs - this.expirySkewMs);
        this.cachedToken = parsed.accessToken;
        this.expiresAt = this.now() + effective;
        return parsed.accessToken;
      } catch (error) {
        if (signal?.aborted) {
          throw abortError();
        }
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          const fromHeader = retryAfterMs(response?.headers.get("Retry-After") ?? null);
          await sleep(fromHeader > 0 ? fromHeader : Math.min(this.baseDelayMs * attempt, MAX_RETRY_DELAY_MS));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/**
 * Wrap a fetch implementation so every request carries a freshly resolved
 * bearer token, and a 401 triggers exactly one forced refresh and replay.
 */
export function authorizedFetch(inner: FetchLike, credential: TokenCredential): FetchLike {
  return async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const signal = init?.signal ?? undefined;
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${await credential.getToken({ signal })}`);
    const first = await inner(input, { ...init, headers });
    if (first.status !== 401) {
      return first;
    }
    await first.body?.cancel();
    headers.set("Authorization", `Bearer ${await credential.getToken({ signal, forceRefresh: true })}`);
    return inner(input, { ...init, headers });
  };
}
