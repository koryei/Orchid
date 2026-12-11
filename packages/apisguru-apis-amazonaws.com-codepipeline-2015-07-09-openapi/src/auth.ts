/**
 * Token handling helpers: secret redaction for error messages and a
 * single-flight refresh guard that collapses concurrent refreshes into one
 * in-flight request (no refresh race, no token leakage).
 */

const REDACTIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[REDACTED]"],
  [
    /((?:token|secret|password|authorization|x-amz-security-token)["']?\s*[:=]\s*["']?)[^"'\s,&}]+/gi,
    "$1[REDACTED]",
  ],
  [/\b[0-9a-f]{32,}\b/gi, "[REDACTED]"],
];

/** Removes bearer tokens, AWS access keys, secrets and long hex tokens. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Options accepted by {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** Performs the actual refresh and resolves the new token. */
  readonly refresh: () => Promise<string>;
  /** Lifetime of a freshly refreshed token in milliseconds. */
  readonly ttlMs?: number;
  /** Refresh this many milliseconds before the token actually expires. */
  readonly skewMs?: number;
  /** Clock used for expiry checks, defaults to `Date.now`. */
  readonly now?: () => number;
}

interface CachedToken {
  readonly token: string;
  readonly expiresAt: number;
}

/**
 * Caches one token and guarantees that concurrent callers share a single
 * refresh promise, so a burst of requests can never trigger a refresh storm
 * or hand out a half-written token.
 */
export class TokenProvider {
  private readonly refreshImpl: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly skewMs: number;
  private readonly clock: () => number;
  private cached: CachedToken | null = null;
  private inFlight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: TokenProviderOptions) {
    this.refreshImpl = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.skewMs = options.skewMs ?? 5_000;
    this.clock = options.now ?? Date.now;
  }

  /** Number of refreshes actually started (one per concurrent burst). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Returns a valid token, refreshing at most once for concurrent callers. */
  async getToken(): Promise<string> {
    const cached = this.cached;
    if (cached !== null && cached.expiresAt - this.skewMs > this.clock()) {
      return cached.token;
    }
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    this.refreshCount += 1;
    const refreshed = this.refreshImpl().then(
      (token) => {
        this.cached = { token, expiresAt: this.clock() + this.ttlMs };
        this.inFlight = null;
        return token;
      },
      (error: unknown) => {
        this.inFlight = null;
        const raw = error instanceof Error ? error.message : "token refresh failed";
        throw new Error(redactSecrets(raw));
      }
    );
    this.inFlight = refreshed;
    return refreshed;
  }

  /** Drops the cached token so the next call refreshes. */
  invalidate(): void {
    this.cached = null;
  }
}
