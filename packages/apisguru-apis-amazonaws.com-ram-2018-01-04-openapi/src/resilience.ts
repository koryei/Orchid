/**
 * Retry, backoff and single-flight token refresh primitives for the RAM SDK.
 *
 * These are the pieces of the transport story that have to be exactly right
 * under adversarial conditions: a server that answers 429 with either form of
 * `Retry-After`, a socket that never answers, an abort that arrives mid-backoff
 * and a burst of concurrent requests that all discover an expired token at the
 * same moment.
 */

/** Upper bound for any computed backoff, in milliseconds. */
export const MAX_BACKOFF_MS = 2000;
/** Base delay for exponential backoff, in milliseconds. */
export const BASE_BACKOFF_MS = 50;

const INTEGER_SECONDS = /^\d+(?:\.\d+)?$/;

/**
 * Parses a `Retry-After` header into milliseconds.
 *
 * Both wire forms from RFC 9110 are accepted: a delay in seconds (`"2"`,
 * `"0.5"`) and an HTTP date (`"Wed, 21 Oct 2015 07:28:00 GMT"`). A date in the
 * past clamps to zero. Returns `null` when the value is absent or unparseable
 * so callers can fall back to exponential backoff.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (INTEGER_SECONDS.test(trimmed)) {
    return Math.round(Number(trimmed) * 1000);
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - now);
}

/** Inputs for {@link computeBackoff}. */
export interface BackoffOptions {
  /** Zero-based attempt that just failed. */
  readonly attempt: number;
  /** Server hint in milliseconds, usually from {@link parseRetryAfter}. */
  readonly retryAfterMs?: number | null;
  readonly baseMs?: number;
  readonly maxMs?: number;
}

/**
 * Delay before the next attempt.
 *
 * A server hint always wins over the exponential guess (including the legal
 * `Retry-After: 0`, which means "retry immediately"), and every result is
 * clamped to `maxMs` so a hostile header cannot stall a request forever.
 */
export function computeBackoff(options: BackoffOptions): number {
  const base = options.baseMs ?? BASE_BACKOFF_MS;
  const max = options.maxMs ?? MAX_BACKOFF_MS;
  const exponential = Math.min(max, base * 2 ** Math.max(0, options.attempt));
  const hinted = options.retryAfterMs;
  if (hinted === null || hinted === undefined) {
    return exponential;
  }
  return Math.min(max, Math.max(0, hinted));
}

function abortReason(signal?: AbortSignal): unknown {
  const reason: unknown = signal?.reason;
  if (reason !== undefined && reason !== null) {
    return reason;
  }
  return new DOMException("The operation was aborted.", "AbortError");
}

/**
 * Sleeps for `ms`, resolving early with a rejection when `signal` aborts.
 *
 * A plain `setTimeout` keeps a retry loop alive long after the caller has given
 * up, which is how aborted requests turn into leaked timers.
 */
export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(abortReason(signal));
      return;
    }
    const cleanup = (): void => {
      signal?.removeEventListener("abort", onAbort);
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      cleanup();
      reject(abortReason(signal));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Refreshes an OAuth-style access token at most once at a time.
 *
 * Concurrent callers that all observe an expired token share a single refresh
 * promise instead of stampeding the authorization server. A rejected refresh is
 * not cached, so the next caller can try again.
 */
export class SingleFlightTokenRefresher {
  private readonly refresh: () => Promise<string>;
  private token: string | null = null;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Number of times the underlying refresh function actually ran. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Cached token, or `null` when it was never fetched or was invalidated. */
  get current(): string | null {
    return this.token;
  }

  /** Drops the cached token; the next {@link getToken} refreshes. */
  invalidate(): void {
    this.token = null;
  }

  /** Returns a valid token, refreshing at most once across all callers. */
  getToken(force = false): Promise<string> {
    if (force) {
      this.invalidate();
    }
    const cached = this.token;
    if (cached !== null) {
      return Promise.resolve(cached);
    }
    const running = this.inflight;
    if (running !== null) {
      return running;
    }
    this.refreshCount += 1;
    const started = this.refresh()
      .then((value) => {
        this.token = value;
        return value;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = started;
    return started;
  }
}
