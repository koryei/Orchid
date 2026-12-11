/**
 * Request lifecycle helpers: caller-abort propagation and retry backoff.
 */

/** Default per-attempt timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 15_000;
/** Default number of retries for transient failures. */
export const DEFAULT_MAX_RETRIES = 2;
/** Default base backoff delay in milliseconds. */
export const DEFAULT_BASE_DELAY_MS = 50;
/** Maximum backoff honoured from a `Retry-After` header, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2_000;

/** HTTP status codes worth retrying. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True when a caller supplied an `AbortSignal` that has already been aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Compute the backoff delay for a retryable response. */
export function retryDelay(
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
