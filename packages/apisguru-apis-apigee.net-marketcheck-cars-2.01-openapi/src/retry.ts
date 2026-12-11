/**
 * Retry policy helpers: classify statuses, parse `Retry-After` (delta-seconds
 * or HTTP-date), and clamp the exponential backoff into a bounded window.
 */

/** Statuses worth retrying: rate limits and transient upstream failures. */
const RETRYABLE: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Longest delay a single retry may wait, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2_000;

/** True for 429/502/503/504 responses. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE.has(status);
}

/**
 * Parse a `Retry-After` header value into milliseconds.
 *
 * Accepts delta-seconds (`"2"`, `"0.5"`) and HTTP-date
 * (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Returns `null` for anything unusable so
 * the caller can fall back to exponential backoff.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_DELAY_MS) : null;
  }
  const when = Date.parse(trimmed);
  if (Number.isNaN(when)) {
    return null;
  }
  const delta = when - now;
  return delta > 0 ? Math.min(delta, MAX_RETRY_DELAY_MS) : null;
}

/** Exponential backoff for attempt `attempt` (0-based), bounded by the cap. */
export function backoffMs(baseDelayMs: number, attempt: number): number {
  return Math.min(Math.max(0, baseDelayMs) * (attempt + 1), MAX_RETRY_DELAY_MS);
}
