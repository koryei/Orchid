/**
 * Retry, timeout and abort resilience for the NetApp SDK.
 *
 * The base client retries transient statuses, but chaos testing shows three
 * gaps: a caller signal that is already aborted still fires the request, an
 * abort that happens mid-flight is retried (burning the remaining attempts), and
 * `Retry-After` only understands delta-seconds, never an HTTP-date. This module
 * fixes all three in one composable fetch wrapper so both the SDK and the MCP
 * server inherit the corrected behaviour.
 */

import type { FetchLike } from "./client";

/** Statuses that signal a transient condition worth retrying. */
export const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Tuning knobs for {@link createResilientFetch}. */
export interface RetryPolicy {
  /** Extra attempts after the first one. */
  readonly maxRetries: number;
  /** First exponential backoff delay in milliseconds. */
  readonly baseDelayMs: number;
  /** Upper bound for any single delay, including a server `Retry-After`. */
  readonly maxDelayMs: number;
  /** Per-attempt timeout in milliseconds (`0` disables the timer). */
  readonly timeoutMs: number;
  /** Whether network failures and timeouts are retried. */
  readonly retryOnTransportError: boolean;
  /** Observability hook fired before every retry. */
  readonly onRetry?: (info: RetryInfo) => void;
}

/** Description of a single scheduled retry. */
export interface RetryInfo {
  readonly attempt: number;
  readonly delayMs: number;
  readonly status: number | null;
  readonly reason: string;
}

/** Conservative defaults shared by the SDK wrappers. */
export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 2,
  baseDelayMs: 50,
  maxDelayMs: 2_000,
  timeoutMs: 15_000,
  retryOnTransportError: true,
};

/** Fetch signature produced by {@link createResilientFetch}. */
export type ResilientFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Read `signal.aborted` without letting the compiler narrow it to a literal. */
function isAborted(signal: AbortSignal | null | undefined): boolean {
  return signal?.aborted === true;
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts both documented forms: delta-seconds (`Retry-After: 30`) and an
 * HTTP-date (`Retry-After: Wed, 21 Oct 2015 07:28:00 GMT`). Returns `null` when
 * the header is absent or unparsable so the caller falls back to backoff.
 */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | null {
  if (header === null) {
    return null;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.max(timestamp - now, 0);
}

/** Exponential backoff for a zero-based attempt, bounded by the policy. */
export function backoffDelay(attempt: number, policy: RetryPolicy = DEFAULT_RETRY_POLICY): number {
  const raw = policy.baseDelayMs * 2 ** Math.max(attempt, 0);
  return Math.round(Math.min(raw, policy.maxDelayMs));
}

/** Delay to wait before the next attempt, honouring a server hint first. */
export function nextDelay(attempt: number, retryAfter: string | null, policy: RetryPolicy): number {
  const hinted = parseRetryAfter(retryAfter);
  if (hinted === null) {
    return backoffDelay(attempt, policy);
  }
  return Math.min(hinted, policy.maxDelayMs);
}

/** Per-attempt abort plumbing combining a timeout with the caller signal. */
export interface AttemptContext {
  readonly signal: AbortSignal;
  readonly didTimeOut: () => boolean;
  readonly dispose: () => void;
}

/**
 * Build the abort signal for one attempt.
 *
 * The signal is already aborted when the caller signal was, and the timeout
 * timer is tracked separately so a timeout can be told apart from a caller
 * cancellation or a plain network failure.
 */
export function createAttemptContext(timeoutMs: number, caller?: AbortSignal | null): AttemptContext {
  const controller = new AbortController();
  let timedOut = false;
  const forward = (): void => controller.abort();
  if (isAborted(caller)) {
    controller.abort();
  } else {
    caller?.addEventListener("abort", forward, { once: true });
  }
  const timer: ReturnType<typeof setTimeout> | null =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;
  return {
    signal: controller.signal,
    didTimeOut: () => timedOut,
    dispose: () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      caller?.removeEventListener("abort", forward);
    },
  };
}

/** Discard a response body so a retried connection is released. */
async function drain(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // A body that cannot be cancelled is already gone; nothing to release.
  }
}

/**
 * Wrap a fetch implementation with timeout, abort propagation and
 * `Retry-After`-aware retries for 429/502/503/504.
 *
 * Cancellation is never retried: an already-aborted caller signal rejects
 * before the first request, and a mid-flight abort rejects as soon as it is
 * observed.
 */
export function createResilientFetch(inner: FetchLike, overrides: Partial<RetryPolicy> = {}): ResilientFetch {
  const policy: RetryPolicy = { ...DEFAULT_RETRY_POLICY, ...overrides };
  return async (input, init) => {
    const caller = init?.signal;
    for (let attempt = 0; attempt <= policy.maxRetries; attempt += 1) {
      if (isAborted(caller)) {
        throw new Error("Request aborted by caller");
      }
      const context = createAttemptContext(policy.timeoutMs, caller);
      try {
        const response = await inner(input, { ...init, signal: context.signal });
        if (!RETRYABLE_STATUSES.has(response.status) || attempt >= policy.maxRetries) {
          return response;
        }
        const delayMs = nextDelay(attempt, response.headers.get("Retry-After"), policy);
        policy.onRetry?.({
          attempt,
          delayMs,
          status: response.status,
          reason: `HTTP ${response.status}`,
        });
        await drain(response);
        await sleep(delayMs);
      } catch (error) {
        if (isAborted(caller)) {
          throw new Error("Request aborted by caller");
        }
        const timedOut = context.didTimeOut();
        if (!timedOut && !policy.retryOnTransportError) {
          throw error instanceof Error ? error : new Error("Request failed");
        }
        if (attempt >= policy.maxRetries) {
          if (timedOut) {
            throw new Error(`Request timed out after ${policy.timeoutMs}ms`);
          }
          throw error instanceof Error ? error : new Error("Request failed");
        }
        const delayMs = backoffDelay(attempt, policy);
        policy.onRetry?.({
          attempt,
          delayMs,
          status: null,
          reason: timedOut ? "timeout" : "transport error",
        });
        await sleep(delayMs);
      } finally {
        context.dispose();
      }
    }
    throw new Error("Request failed");
  };
}
