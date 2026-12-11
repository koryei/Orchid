/**
 * Retry, backoff and abort plumbing shared by the SDK client and its tests.
 *
 * The helpers are pure (a clock can be injected) so chaos scenarios are
 * deterministic: no test has to sleep for a real Retry-After window.
 */

/** Status codes that a client may safely retry. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** True when a response status is transient. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts both forms allowed by RFC 9110: delta-seconds (`"2"`, `"0.5"`) and
 * an HTTP-date (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Returns `undefined` for a
 * missing or unparseable header, and never a negative delay.
 */
export function parseRetryAfter(header: string | null | undefined, now: number = Date.now()): number | undefined {
  if (header === null || header === undefined) {
    return undefined;
  }
  const value = header.trim();
  if (value.length === 0) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const seconds = Number(value);
    if (!Number.isFinite(seconds)) {
      return undefined;
    }
    return Math.max(0, Math.round(seconds * 1000));
  }
  const when = Date.parse(value);
  if (!Number.isFinite(when)) {
    return undefined;
  }
  return Math.max(0, when - now);
}

/**
 * Delay before retry `attempt` (0-based).
 *
 * A server-provided `Retry-After` wins over exponential backoff but is always
 * clamped to `capMs`, so a hostile `Retry-After: 86400` cannot stall a request
 * for a day. Without a header the delay doubles per attempt.
 */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  retryAfterMs?: number,
  capMs = 2_000
): number {
  const base = Math.max(0, baseDelayMs);
  const cap = Math.max(0, capMs);
  if (retryAfterMs !== undefined && Number.isFinite(retryAfterMs) && retryAfterMs >= 0) {
    return Math.min(retryAfterMs, cap);
  }
  const grown = base * 2 ** Math.max(0, attempt);
  return Math.min(grown, cap);
}

/** Error raised when the caller aborted the request. */
export class AbortedError extends Error {
  readonly aborted = true;

  constructor(message = "Request aborted by caller") {
    super(message);
    this.name = "AbortedError";
  }
}

/** Throw an {@link AbortedError} when the signal is already aborted. */
export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new AbortedError();
  }
}

/**
 * Sleep that rejects as soon as `signal` aborts, and always removes its
 * listener and timer so a retry loop cannot leak either.
 */
export function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new AbortedError());
  }
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new AbortedError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** A resolved retry decision for one attempt. */
export interface RetryDecision {
  readonly retry: boolean;
  readonly delayMs: number;
}

/**
 * Decide whether an attempt may be retried.
 * Caller aborts and non-transient statuses are always terminal.
 */
export function decideRetry(input: {
  attempt: number;
  maxRetries: number;
  status?: number;
  retryAfterHeader?: string | null;
  baseDelayMs: number;
  capMs?: number;
  aborted?: boolean;
  now?: number;
}): RetryDecision {
  if (input.aborted === true || input.attempt >= input.maxRetries) {
    return { retry: false, delayMs: 0 };
  }
  if (input.status !== undefined && !isRetryableStatus(input.status)) {
    return { retry: false, delayMs: 0 };
  }
  const retryAfter = parseRetryAfter(input.retryAfterHeader, input.now ?? Date.now());
  return {
    retry: true,
    delayMs: backoffDelay(input.attempt, input.baseDelayMs, retryAfter, input.capMs ?? 2_000),
  };
}

/**
 * Run `task` until it succeeds, the retry budget is spent, or the caller aborts.
 * `task` receives the attempt index and must throw to request a retry.
 */
export async function withRetries<T>(
  task: (attempt: number) => Promise<T>,
  policy: { maxRetries: number; baseDelayMs: number; capMs?: number; signal?: AbortSignal }
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= policy.maxRetries; attempt += 1) {
    throwIfAborted(policy.signal);
    try {
      return await task(attempt);
    } catch (error) {
      if (error instanceof AbortedError) {
        throw error;
      }
      lastError = error;
      if (attempt >= policy.maxRetries) {
        break;
      }
      await sleepAbortable(backoffDelay(attempt, policy.baseDelayMs, undefined, policy.capMs), policy.signal);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Retry policy exhausted");
}
