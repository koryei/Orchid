/** Retry policy helpers shared by the OpenChannel SDK client. */

/** Upper bound for any single backoff wait (milliseconds). */
export const MAX_RETRY_DELAY_MS = 2_000;

/** Status codes worth retrying: rate limits and transient gateway outages. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/**
 * Parse a `Retry-After` header, which RFC 9110 allows to be either
 * delta-seconds or an HTTP-date. Returns `undefined` when absent or invalid.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : undefined;
  }
  const at = Date.parse(trimmed);
  if (!Number.isFinite(at)) {
    return undefined;
  }
  const delta = at - now;
  return delta > 0 ? delta : undefined;
}

/** Backoff for one failed attempt: honour `Retry-After`, else linear base delay. */
export function retryDelay(
  retryAfter: string | null,
  attempt: number,
  baseDelayMs: number,
  now: number = Date.now()
): number {
  const honoured = parseRetryAfter(retryAfter, now);
  if (honoured !== undefined) {
    return Math.min(honoured, MAX_RETRY_DELAY_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/** Promise-based delay used between retry attempts. */
export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
