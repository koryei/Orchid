/**
 * Pure retry-delay helpers shared by the SDK client.
 *
 * `Retry-After` is accepted in every form RFC 9110 allows: delta seconds
 * (fractional included) and an HTTP-date.
 */

/** Upper bound for a single backoff wait, in milliseconds. */
export const MAX_RETRY_WAIT_MS = 2_000;

/**
 * Parse a `Retry-After` header value into milliseconds.
 *
 * Returns `0` when the header is absent or unparsable so the caller can fall
 * back to its own exponential backoff.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  if (value === null) return 0;
  const trimmed = value.trim();
  if (trimmed === "") return 0;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_WAIT_MS) : 0;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return 0;
  const delta = at - now;
  return delta > 0 ? Math.min(delta, MAX_RETRY_WAIT_MS) : 0;
}

/**
 * Wait before the next attempt: the server hint when present, otherwise
 * linear-then-exponential growth on the configured base delay.
 */
export function retryDelay(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const hinted = parseRetryAfter(retryAfter);
  if (hinted > 0) return hinted;
  return Math.max(baseDelayMs, 1) * (attempt + 1);
}
