/**
 * Request lifecycle helpers: caller-abort propagation, retry backoff and
 * timeout classification.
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

/** Error raised when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, message?: string) {
    super(message ?? `timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Resolve after `ms` milliseconds, rejecting as soon as `signal` aborts so a
 * retry backoff never outlives the caller's cancellation.
 */
export function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms > 0 ? ms : 0);
    if (signal?.aborted === true) {
      onAbort();
    } else {
      signal?.addEventListener("abort", onAbort, { once: true });
    }
  });
}

/** True when a caller supplied an `AbortSignal` that has already been aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/**
 * Compute the backoff delay for a retryable response.
 *
 * `Retry-After` is accepted both as delta-seconds and as an HTTP-date; anything
 * unparsable falls back to linear backoff and every value is capped at
 * {@link MAX_RETRY_AFTER_MS}.
 */
export function retryDelay(
  retryAfterHeader: string | null,
  attempt: number,
  baseDelayMs: number
): number {
  const fallback = baseDelayMs * (attempt + 1);
  const raw = (retryAfterHeader ?? "").trim();
  if (raw.length === 0) {
    return fallback;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(Math.round(seconds * 1000), MAX_RETRY_AFTER_MS);
  }
  const delta = Date.parse(raw) - Date.now();
  return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : fallback;
}
