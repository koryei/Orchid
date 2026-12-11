/**
 * Retry policy shared by the SDK transport: transient-status classification,
 * `Retry-After` parsing (delta-seconds and HTTP-date) and bounded exponential
 * backoff.
 */

/** Statuses that the service may return transiently and that are safe to retry. */
export const RETRYABLE_STATUSES: readonly number[] = [429, 500, 502, 503, 504];

/** True when `status` is a transient failure worth retrying. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUSES.includes(status);
}

/** Upper bound for a single backoff sleep, in milliseconds. */
export const MAX_BACKOFF_MS = 2_000;

/**
 * Delay before the next attempt.
 *
 * Honours `Retry-After` (delta-seconds or HTTP-date) when it yields a positive
 * delay, otherwise applies capped exponential backoff derived from `attempt`.
 */
export function nextBackoffMs(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null,
  nowMs: number = Date.now()
): number {
  const raw = retryAfter?.trim() ?? "";
  if (raw !== "") {
    const seconds = Number(raw);
    const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(raw) - nowMs;
    if (delay > 0) {
      return Math.min(delay, MAX_BACKOFF_MS);
    }
  }
  return Math.min(baseDelayMs * 2 ** attempt, MAX_BACKOFF_MS);
}

/** Normalises a user-supplied retry count to a non-negative integer. */
export function normaliseRetries(value: number | undefined, fallback: number): number {
  return value === undefined || !Number.isFinite(value) ? fallback : Math.max(0, Math.floor(value));
}

/** Normalises a user-supplied timeout to a positive number of milliseconds. */
export function normaliseTimeout(value: number | undefined, fallback: number): number {
  return value === undefined || !Number.isFinite(value) || value <= 0 ? fallback : value;
}
