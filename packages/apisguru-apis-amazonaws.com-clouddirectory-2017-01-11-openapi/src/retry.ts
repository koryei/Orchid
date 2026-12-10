/**
 * Retry policy helpers shared by the SDK client.
 *
 * Statuses, `Retry-After` parsing (delta seconds and HTTP dates), the
 * exponential backoff calculation and abort inspection live here so they stay
 * unit-testable without a network or a clock.
 */

/** Statuses that the client retries when attempts remain. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Upper bound applied to any single backoff delay. */
export const MAX_RETRY_DELAY_MS = 2000;

/** True when the signal exists and has already been aborted. */
export function isAborted(signal: AbortSignal | null | undefined): boolean {
  return signal !== null && signal !== undefined && signal.aborted;
}

/**
 * Parses a `Retry-After` header value into milliseconds.
 *
 * Accepts delta seconds (`"0"`, `"2.5"`) and HTTP dates. Returns `null` when
 * the header is absent or unparseable so callers fall back to backoff.
 */
export function parseRetryAfter(value: string | null, nowMs: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.max(0, timestamp - nowMs);
}

/**
 * Delay before the next attempt.
 *
 * A valid `Retry-After` header wins (clamped to {@link MAX_RETRY_DELAY_MS}),
 * otherwise the delay grows exponentially from `baseDelayMs`.
 */
export function retryDelayMs(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null,
  nowMs: number = Date.now()
): number {
  const headerMs = parseRetryAfter(retryAfter, nowMs);
  if (headerMs !== null) {
    return Math.min(headerMs, MAX_RETRY_DELAY_MS);
  }
  return Math.min(baseDelayMs * 2 ** attempt, MAX_RETRY_DELAY_MS);
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
