/**
 * Retry/backoff helpers shared by the SDK client.
 *
 * Kept in a separate module so the retry policy is unit-testable in isolation
 * from the HTTP transport.
 */

/** Statuses that are safe to retry for idempotent reads. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Upper bound for a server-requested delay, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2_000;

/**
 * Compute the delay before the next attempt.
 *
 * Honours a numeric `Retry-After` header (capped at {@link MAX_RETRY_DELAY_MS})
 * and otherwise falls back to linear backoff.
 */
export function computeRetryDelay(
  retryAfterHeader: string | null,
  attempt: number,
  baseDelayMs: number
): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
