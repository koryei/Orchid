/**
 * Internal transport primitives shared by the SDK client: retry
 * classification and `Retry-After` parsing.
 */

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Upper bound applied to any publisher supplied `Retry-After` delay. */
export const MAX_RETRY_AFTER_MS = 2000;

/** True when the HTTP status is worth retrying (rate limit or transient gateway). */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUSES.has(status);
}

/**
 * Computes the backoff delay before the next attempt. A positive
 * `Retry-After` header (in seconds) wins over linear backoff, capped at
 * {@link MAX_RETRY_AFTER_MS}.
 */
export function retryDelayMs(
  retryAfterHeader: string | null,
  attempt: number,
  baseDelayMs: number
): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}
