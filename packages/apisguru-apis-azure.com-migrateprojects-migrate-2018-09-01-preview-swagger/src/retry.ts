/**
 * Pure retry and OAuth-refresh primitives: `Retry-After` parsing,
 * deterministic capped backoff and single-flight token refresh. No imports, so
 * both the SDK client and the MCP layer can depend on it.
 */

/** Default ceiling applied to any computed retry delay. */
export const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;

/**
 * Parses a `Retry-After` header value.
 *
 * Accepts both RFC 7231 forms: a non-negative number of delta seconds and an
 * HTTP date. Returns milliseconds, or `undefined` when the header is absent or
 * unparseable.
 */
export function parseRetryAfter(
  value: string | null | undefined,
  now: number = Date.now()
): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const raw = value.trim();
  if (raw.length === 0) {
    return undefined;
  }
  if (/^\d+$/.test(raw)) {
    return Number(raw) * 1000;
  }
  if (!/[A-Za-z]/.test(raw)) {
    return undefined;
  }
  const timestamp = Date.parse(raw);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }
  return Math.max(0, timestamp - now);
}

/**
 * Computes a deterministic retry delay: the server-provided `Retry-After`
 * when it is positive, otherwise exponential backoff, always clamped to
 * `[0, maxDelayMs]`.
 */
export function computeBackoff(
  attempt: number,
  baseDelayMs = 50,
  retryAfterMs?: number,
  maxDelayMs = DEFAULT_MAX_RETRY_DELAY_MS
): number {
  const exponential = baseDelayMs * 2 ** Math.max(0, attempt);
  const requested = retryAfterMs !== undefined && retryAfterMs > 0 ? retryAfterMs : exponential;
  return Math.min(Math.max(requested, 0), maxDelayMs);
}

/**
 * Single-flight OAuth token refresher.
 *
 * Concurrent {@link TokenRefresher.get} calls share one provider invocation;
 * a rejected refresh clears the in-flight slot so the next caller retries.
 */
export class TokenRefresher {
  private readonly provider: () => string | Promise<string>;
  private inflight: Promise<string> | null = null;
  private cached: string | undefined = undefined;
  private refreshes = 0;

  constructor(provider: () => string | Promise<string>) {
    this.provider = provider;
  }

  /** Number of times the underlying provider was actually invoked. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** True while a refresh is in flight. */
  get isRefreshing(): boolean {
    return this.inflight !== null;
  }

  /** Returns the cached token, joining an in-flight refresh or starting one. */
  get(): Promise<string> {
    if (this.cached !== undefined) {
      return Promise.resolve(this.cached);
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    this.refreshes += 1;
    const pending = Promise.resolve()
      .then(() => this.provider())
      .then((token) => {
        this.cached = token;
        return token;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }

  /** Drops the cached token so the next {@link TokenRefresher.get} refreshes. */
  invalidate(): void {
    this.cached = undefined;
  }
}
