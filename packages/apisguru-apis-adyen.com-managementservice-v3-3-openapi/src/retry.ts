/**
 * Shared retry primitives: transient status classes, Retry-After aware
 * backoff and an abortable sleep.
 */

/** Status codes treated as transient failures by the SDK. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Default ceiling applied to a single backoff delay. */
export const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;

/** HTTP-date hints always carry letters; bare numbers and junk do not. */
const HTTP_DATE = /[a-z]/i;

/** Returns true when a status code is worth retrying. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/**
 * Computes the delay before the next attempt.
 *
 * A `Retry-After` header wins when present, in either of its two legal forms
 * (delay-seconds or an HTTP date); otherwise the delay grows exponentially
 * from a 50 ms base. Every delay is clamped to `cap`, so a hostile or buggy
 * server can never stall a caller for an unbounded time.
 */
export function retryDelayMs(
  attempt: number,
  retryAfter: string | null,
  cap: number = DEFAULT_MAX_RETRY_DELAY_MS
): number {
  if (retryAfter !== null) {
    const raw = retryAfter.trim();
    const seconds = Number(raw);
    if (raw.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, cap);
    }
    if (HTTP_DATE.test(raw)) {
      const at = Date.parse(raw);
      if (!Number.isNaN(at)) {
        return Math.min(Math.max(at - Date.now(), 0), cap);
      }
    }
  }
  return Math.min(50 * 2 ** attempt, cap);
}

/**
 * Sleeps for `ms`, rejecting immediately with an `AbortError` when `signal`
 * aborts, so a cancelled caller never waits out a backoff window.
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
