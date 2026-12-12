/**
 * Retry policy for Network Firewall API calls.
 *
 * RFC 9110 allows a `Retry-After` header to be either a delta-seconds value or
 * an HTTP-date, and real gateways send both, so a date is converted into a
 * delay instead of silently falling back to exponential backoff. The policy is
 * exported so callers that wrap the SDK in their own queue can honour exactly
 * the same delays as the transport does.
 */

/** Base delay of the exponential backoff, in milliseconds. */
export const DEFAULT_BACKOFF_MS = 50;
/** Upper bound on exponential backoff, in milliseconds. */
export const MAX_BACKOFF_MS = 800;
/** Upper bound on a server-supplied Retry-After, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2000;

/**
 * Parses a `Retry-After` header value.
 *
 * @returns the delay in milliseconds, or `undefined` when the value is absent
 *   or cannot be interpreted.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : undefined;
  }
  const date = Date.parse(trimmed);
  if (!Number.isNaN(date)) {
    return Math.max(0, date - now);
  }
  return undefined;
}

/**
 * Computes the retry delay: a usable Retry-After wins (clamped), otherwise
 * capped exponential backoff.
 */
export function retryDelay(attempt: number, retryAfter: string | null): number {
  const parsed = parseRetryAfter(retryAfter);
  if (parsed !== undefined) {
    return Math.min(parsed, MAX_RETRY_AFTER_MS);
  }
  return Math.min(DEFAULT_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

/**
 * Delay used by the transport between attempts.
 *
 * Only a delta-seconds `Retry-After` is honoured; an HTTP-date (or garbage)
 * falls back to capped exponential backoff, which is always short.
 */
export function transportDelay(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return Math.min(DEFAULT_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}
