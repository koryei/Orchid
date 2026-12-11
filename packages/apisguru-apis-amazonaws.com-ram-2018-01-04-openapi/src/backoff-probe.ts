/**
 * Retry-delay policy shared by the SDK transport and by callers that wrap it.
 *
 * Combines the `Retry-After` parser with the clamping backoff calculator so a
 * single call turns a raw response header into a safe sleep duration.
 */
import { computeBackoff, parseRetryAfter } from "./resilience";

/** Inputs for {@link retryDelayMs}. */
export interface RetryDelayOptions {
  /** Zero-based attempt that just failed. */
  readonly attempt: number;
  /** Raw `Retry-After` header value, or `null` when the server sent none. */
  readonly retryAfter?: string | null;
  /** Base of the exponential backoff, in milliseconds. */
  readonly baseMs?: number;
  /** Upper bound for the result, in milliseconds. */
  readonly maxMs?: number;
  /** Clock used to resolve an HTTP-date `Retry-After`. */
  readonly now?: number;
}

/**
 * Milliseconds to wait before the next attempt.
 *
 * A numeric or HTTP-date `Retry-After` wins over the exponential guess and
 * every result is clamped, so a hostile header cannot stall a request.
 */
export function retryDelayMs(options: RetryDelayOptions): number {
  return computeBackoff({
    attempt: options.attempt,
    retryAfterMs: parseRetryAfter(options.retryAfter ?? null, options.now),
    baseMs: options.baseMs,
    maxMs: options.maxMs,
  });
}

/**
 * Delay for a retried SDK request: the server hint when it is usable,
 * otherwise linear backoff `baseMs * (attempt + 1)`.
 */
export function sdkBackoffMs(
  attempt: number,
  baseMs: number,
  retryAfter: string | null
): number {
  return retryDelayMs({
    attempt,
    retryAfter,
    baseMs,
    maxMs: Math.max(baseMs, 2000),
  });
}
