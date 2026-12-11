/**
 * Retry helpers shared by the SDK transport: an abort-aware backoff sleep and
 * a `Retry-After` parser that understands both delta-seconds and HTTP-date
 * forms (Azure sends either depending on the front door that answered).
 */

/** Upper bound on any single backoff sleep, in milliseconds. */
export const MAX_BACKOFF_MS = 2_000;

/**
 * Sleep for `ms` milliseconds, rejecting immediately when `signal` aborts so a
 * caller is never held hostage by a long `Retry-After` after giving up.
 */
export function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      cleanup();
      reject(new Error("Request aborted"));
    };
    const cleanup = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Compute the backoff before the next attempt: honour `Retry-After` (seconds
 * or HTTP-date), otherwise fall back to linear backoff on `baseDelayMs`.
 */
export function retryDelay(header: string | null, baseDelayMs: number, attempt: number): number {
  if (header !== null && header.trim().length > 0) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) {
      return Math.min(Math.max(seconds, 0) * 1000, MAX_BACKOFF_MS);
    }
    const date = Date.parse(header);
    if (!Number.isNaN(date)) {
      return Math.min(Math.max(date - Date.now(), 0), MAX_BACKOFF_MS);
    }
  }
  return baseDelayMs * (attempt + 1);
}
