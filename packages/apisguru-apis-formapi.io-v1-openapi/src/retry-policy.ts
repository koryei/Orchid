/**
 * Retry/backoff policy helpers for the DocSpring SDK.
 *
 * Kept in a separate module so the request choke point stays readable and the
 * policy can be unit-tested without a network round trip.
 */

/** HTTP statuses that are worth retrying (rate limit + transient gateway). */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Upper bound for any single backoff sleep, in milliseconds. */
export const MAX_BACKOFF_MS = 2000;

/**
 * Upper bound for a server-supplied `Retry-After` hint, in milliseconds.
 *
 * A hostile or misconfigured upstream can ask for hours; clamping keeps the
 * client responsive while still honouring the hint's ordering.
 */
export const MAX_RETRY_AFTER_MS = 1000;

/**
 * Parse a `Retry-After` header value.
 *
 * RFC 9110 allows either delta-seconds (`"120"`) or an HTTP-date
 * (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Returns milliseconds, or `null` when the
 * header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - now);
}

/** Compute the sleep before the next attempt. */
export function backoffDelay(
  retryAfterMs: number | null,
  attempt: number,
  baseDelayMs: number,
  exponential: boolean
): number {
  if (retryAfterMs !== null && Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    return Math.min(retryAfterMs, MAX_RETRY_AFTER_MS);
  }
  const factor = exponential ? 2 ** attempt : 1;
  return Math.min(baseDelayMs * factor * (attempt + 1), MAX_BACKOFF_MS);
}

/** The caller cancelled the request: this must never be retried. */
export class AbortedError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortedError";
  }
}

/** True when the error came from the caller's own AbortSignal. */
export function isCallerAbort(error: unknown, signal: AbortSignal | undefined): boolean {
  if (error instanceof AbortedError) {
    return true;
  }
  if (signal === undefined || !signal.aborted) {
    return false;
  }
  return error instanceof Error && error.name === "AbortError";
}
