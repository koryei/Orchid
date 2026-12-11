/**
 * Retry policy shared by the SDK client: which HTTP statuses are transient,
 * how `Retry-After` is parsed (both delta-seconds and HTTP-date forms), how the
 * exponential backoff with jitter is computed, and how a caller cancellation
 * signal races a sleeping backoff.
 */

/** Status codes the client retries by default. */
export const RETRYABLE_STATUS: readonly number[] = [408, 429, 500, 502, 503, 504];

/** Highest delay a single backoff sleep may take. */
export const MAX_DELAY_MS = 2_000;

/** Whether a response status is worth another attempt. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.includes(status);
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts both the delta-seconds form (`Retry-After: 2`) and the HTTP-date form
 * (`Retry-After: Wed, 21 Oct 2015 07:28:00 GMT`). Returns `undefined` when the
 * header is absent or unparseable so the caller can fall back to backoff.
 */
export function parseRetryAfter(raw: string | null, now: number = Date.now()): number | undefined {
  if (raw === null) {
    return undefined;
  }
  const value = raw.trim();
  if (value.length === 0) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    return Math.min(Number(value) * 1000, MAX_DELAY_MS);
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.min(Math.max(date - now, 0), MAX_DELAY_MS);
}

/**
 * Exponential backoff with full jitter for one attempt.
 *
 * `delay = random(0, min(base * 2^attempt, MAX_DELAY_MS))`, so a thundering herd
 * of clients does not retry in lockstep. `random` is injectable for tests.
 */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  random: () => number = Math.random
): number {
  const ceiling = Math.min(baseDelayMs * 2 ** attempt, MAX_DELAY_MS);
  return Math.floor(random() * ceiling);
}

/** Sleep for `ms`, rejecting immediately if `signal` aborts first. */
export function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted === true) {
    return Promise.reject(new Error("Request aborted"));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** True when the optional signal exists and has already fired. */
export function isAborted(signal: AbortSignal | undefined | null): boolean {
  return signal !== undefined && signal !== null && signal.aborted;
}
