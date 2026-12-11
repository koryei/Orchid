/**
 * Shared HTTP resilience primitives used by the SDK client: abortable
 * backoff, `Retry-After` parsing and a single-flight OAuth token source.
 */
import type { OAuthTokenOptions } from "./types";

/** Default safety margin (ms) before a token expiry that forces a refresh. */
export const EXPIRY_SKEW_MS = 30_000;

/**
 * Normalise the reason carried by an `AbortSignal` into an `Error`.
 *
 * A caller-supplied reason is propagated verbatim so its message survives;
 * the runtime default (`DOMException: The operation was aborted`) is kept too.
 */
export function abortReason(signal?: AbortSignal): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) return reason;
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Wait `ms` milliseconds, rejecting as soon as `signal` aborts.
 *
 * Used for retry backoff so a cancelled caller never waits for the full
 * `Retry-After` window before observing the cancellation.
 */
export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return signal?.aborted ? Promise.reject(abortReason(signal)) : Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortReason(signal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse an HTTP `Retry-After` header (delta-seconds or HTTP-date) into
 * milliseconds. Returns `undefined` when the header is absent or invalid so
 * callers can fall back to exponential backoff.
 */
export function parseRetryAfter(value: string | null | undefined, now: number = Date.now()): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, date - now);
}

/**
 * OAuth access token holder shared by every concurrent request.
 *
 * When the token is missing, expired or inside the expiry skew, exactly one
 * refresh is started: all concurrent waiters receive the same promise, so a
 * burst of parallel calls can never race several refreshes (and can never
 * invalidate a freshly rotated refresh token).
 */
export class TokenSource {
  private token: string;
  private expiresAt: number;
  private pending: Promise<string> | undefined;
  private readonly refreshFn: () => Promise<{ token: string; expiresAt?: number }>;
  private readonly skewMs: number;

  constructor(options: OAuthTokenOptions) {
    this.token = options.token ?? "";
    this.expiresAt = options.expiresAt ?? 0;
    this.refreshFn = options.refresh;
    this.skewMs = options.skewMs ?? EXPIRY_SKEW_MS;
  }

  /** Whether the cached token is still usable at `now`. */
  fresh(now: number = Date.now()): boolean {
    if (!this.token) return false;
    return this.expiresAt === 0 || now < this.expiresAt - this.skewMs;
  }

  /** Current token, refreshed at most once for any number of waiters. */
  get(): Promise<string> {
    if (this.fresh()) return Promise.resolve(this.token);
    this.pending ??= this.refresh();
    return this.pending;
  }

  private async refresh(): Promise<string> {
    try {
      const next = await this.refreshFn();
      this.token = next.token;
      this.expiresAt = next.expiresAt ?? 0;
      return next.token;
    } finally {
      this.pending = undefined;
    }
  }
}
