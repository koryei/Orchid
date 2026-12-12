/**
 * Retrying `fetch` middleware for the RAM SDK.
 *
 * `RamClient` accepts a `fetch` implementation, so transport hardening can be
 * layered on without touching the SDK surface:
 *
 *     new RamClient({ fetch: withRetry(globalThis.fetch, { maxRetries: 3 }) })
 *
 * The middleware honours both `Retry-After` wire forms, backs off
 * exponentially when the server sends no hint, clamps hostile hints, and stops
 * its backoff immediately when the caller aborts.
 */
import { computeBackoff, parseRetryAfter } from "./backoff";
import { abortableSleep } from "./resilience";

/** Statuses worth retrying by default: throttling plus transient outages. */
export const DEFAULT_RETRYABLE_STATUSES: readonly number[] = [408, 425, 429, 500, 502, 503, 504];

/** Configuration for {@link withRetry}. */
export interface RetryOptions {
  /** Retries after the first attempt. Defaults to 3. */
  maxRetries?: number;
  /** Statuses that trigger a retry. Defaults to {@link DEFAULT_RETRYABLE_STATUSES}. */
  retryableStatuses?: readonly number[];
  /** Signal that cancels pending backoff sleeps. */
  signal?: AbortSignal;
  /** Base of the exponential backoff, in milliseconds. */
  baseMs?: number;
  /** Upper bound for a single backoff sleep, in milliseconds. */
  maxMs?: number;
}

/** True when `signal` exists and has been aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Reason to reject with when the caller's signal already fired. */
function abortError(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason;
  return reason === undefined || reason === null
    ? new DOMException("The operation was aborted.", "AbortError")
    : reason;
}

/**
 * Wraps a fetch implementation with retry, backoff and abort handling.
 *
 * Every attempt reuses the original `input` and `init`; the request body is a
 * string in this SDK, so it can be replayed safely.
 */
export function withRetry(
  inner: typeof globalThis.fetch,
  options: RetryOptions = {}
): typeof globalThis.fetch {
  const maxRetries = options.maxRetries ?? 3;
  const retryable = new Set(options.retryableStatuses ?? DEFAULT_RETRYABLE_STATUSES);

  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const signal = options.signal ?? init?.signal ?? undefined;
    if (signal !== undefined && isAborted(signal)) {
      throw abortError(signal);
    }
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        const response = await inner(input, init);
        if (!retryable.has(response.status) || attempt === maxRetries) {
          return response;
        }
        const hint = parseRetryAfter(response.headers.get("Retry-After"));
        if (response.body !== null) {
          await response.body.cancel();
        }
        await abortableSleep(
          computeBackoff({
            attempt,
            retryAfterMs: hint,
            baseMs: options.baseMs,
            maxMs: options.maxMs,
          }),
          signal
        );
      } catch (error) {
        lastError = error;
        if (isAborted(signal) || attempt === maxRetries) {
          throw error;
        }
        await abortableSleep(
          computeBackoff({ attempt, baseMs: options.baseMs, maxMs: options.maxMs }),
          signal
        );
      }
    }
    throw lastError;
  };

  return impl as typeof globalThis.fetch;
}
