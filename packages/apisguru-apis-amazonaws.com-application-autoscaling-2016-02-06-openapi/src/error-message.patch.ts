/**
 * Retry policy helpers for the SDK.
 *
 * `Retry-After` is only trustworthy when it is a positive number of seconds
 * (AWS throttling responses use that form); HTTP-date values and garbage are
 * ignored so a hostile or broken header cannot stall a caller for hours.
 */

/** Upper bound for a single Retry-After wait, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2_000;

/**
 * Parses a `Retry-After` header value into milliseconds.
 *
 * Returns `null` when the header is missing, non numeric or not positive.
 */
export function parseRetryAfterMs(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const seconds = Number(raw.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
}

/**
 * Delay before the next attempt: the honoured `Retry-After`, or linear
 * exponential backoff based on the attempt number.
 */
export function retryDelayMs(
  retryAfter: string | null,
  attempt: number,
  baseDelayMs: number
): number {
  return parseRetryAfterMs(retryAfter) ?? baseDelayMs * (attempt + 1);
}
