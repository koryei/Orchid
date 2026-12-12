/**
 * Retry, backoff primitives for the RAM SDK.
 *
 * A server that answers 429 with either form of `Retry-After` must never stall
 * a request: every hint is parsed and clamped.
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
