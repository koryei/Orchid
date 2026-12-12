/**
 * Retry policy shared by the AEM SDK client.
 *
 * Throttling (429) and transient gateway/server failures (502, 503, 504) are
 * worth retrying. Everything else fails fast, and a bounded `Retry-After`
 * header always wins over linear backoff.
 */

/** HTTP statuses treated as transient and retried with backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** True when an HTTP status should be retried with backoff. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Delay before the next attempt.
 *
 * A positive `Retry-After` value (in seconds) is honoured but capped at
 * {@link MAX_RETRY_AFTER_MS}; anything else falls back to linear backoff.
 */
export const MAX_RETRY_AFTER_MS = 2_000;

/** Upper bound applied to a `Retry-After` header, in milliseconds. */
export function retryDelay(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null || retryAfter.trim().length === 0 ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}
