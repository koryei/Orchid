/**
 * Shared retry, backoff and abort helpers used by the transport layer and the
 * token-managing fetch wrapper.
 */

/** HTTP statuses that are worth retrying. */
export const RETRYABLE_STATUSES: readonly number[] = [429, 500, 502, 503, 504];

/** Upper bound for any single backoff sleep. */
export const MAX_BACKOFF_MS = 2000;

/** Base delay for exponential backoff. */
export const BASE_BACKOFF_MS = 50;

/** True when the status is transient and the request may be retried. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUSES.includes(status);
}

/**
 * Delay before the next attempt.
 *
 * Honours a `Retry-After` header given either as delta-seconds or as an HTTP
 * date, clamps it to {@link MAX_BACKOFF_MS}, and otherwise falls back to linear
 * backoff.
 */
export function backoffDelayMs(attempt: number, retryAfter?: string | null): number {
  if (retryAfter !== null && retryAfter !== undefined) {
    const trimmed = retryAfter.trim();
    if (trimmed.length > 0) {
      const seconds = Number(trimmed);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, MAX_BACKOFF_MS);
      }
      const at = Date.parse(trimmed);
      if (Number.isFinite(at)) {
        const delta = at - Date.now();
        return delta > 0 ? Math.min(delta, MAX_BACKOFF_MS) : 0;
      }
    }
  }
  return Math.min(BASE_BACKOFF_MS * (attempt + 1), MAX_BACKOFF_MS);
}

/** Error with `name` set to `AbortError`, matching platform abort semantics. */
export function abortError(message = "The request was aborted"): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

/** A controller linked to an optional external signal and a timeout. */
export interface LinkedAbort {
  readonly controller: AbortController;
  /** Clears the timeout and detaches from the external signal. */
  release(): void;
}

/**
 * Creates an {@link AbortController} that aborts on timeout or when `external`
 * aborts. An already-aborted `external` aborts the controller immediately, so a
 * cancelled caller never starts a request.
 */
export function linkAbort(external: AbortSignal | undefined, timeoutMs: number): LinkedAbort {
  const controller = new AbortController();
  const timer: ReturnType<typeof setTimeout> | null =
    timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const onAbort = (): void => controller.abort();
  if (external?.aborted === true) {
    controller.abort();
  }
  external?.addEventListener("abort", onAbort);
  return {
    controller,
    release(): void {
      if (timer !== null) {
        clearTimeout(timer);
      }
      external?.removeEventListener("abort", onAbort);
    },
  };
}
