/**
 * Retry, backoff, abort and redaction helpers shared by SDK consumers.
 *
 * These are the exact semantics a robust client needs when AWS Elastic
 * Disaster Recovery throttles (429 with `Retry-After`), returns transient
 * 502/503/504 outages, or when a caller cancels a request mid-flight.
 */

/** Retry budget and backoff shape. */
export interface RetryPolicy {
  /** Number of retries after the first attempt. */
  readonly maxRetries: number;
  /** Delay of the first retry in milliseconds. */
  readonly baseDelayMs: number;
  /** Upper bound for any single delay. */
  readonly maxDelayMs: number;
  /** HTTP statuses that are safe to retry. */
  readonly retryableStatuses: readonly number[];
}

/** Default policy: two retries, exponential 50 ms backoff capped at 2 s. */
export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 2,
  baseDelayMs: 50,
  maxDelayMs: 2_000,
  retryableStatuses: [429, 500, 502, 503, 504],
};

/** Whether `status` is part of the retryable set of `policy`. */
export function isRetryableStatus(
  status: number,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY
): boolean {
  return policy.retryableStatuses.includes(status);
}

/**
 * Parses a `Retry-After` header value into milliseconds.
 *
 * Accepts both the delta-seconds form (`"1"`, `"0.5"`) and the HTTP-date form
 * (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Returns `null` when the value is absent
 * or unparseable.
 */
export function parseRetryAfter(
  value: string | null | undefined,
  nowMs: number = Date.now()
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds <= 0 ? 0 : Math.round(seconds * 1000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - nowMs);
}

/**
 * Delay before retry number `attempt` (0 based).
 *
 * A server supplied `Retry-After` always wins, then exponential backoff with
 * full jitter is used. Every result is clamped to `policy.maxDelayMs`.
 */
export function backoffDelay(
  attempt: number,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY,
  retryAfterMs: number | null = null,
  random: () => number = Math.random
): number {
  if (retryAfterMs !== null) {
    return Math.min(Math.max(0, retryAfterMs), policy.maxDelayMs);
  }
  const exponential = policy.baseDelayMs * 2 ** Math.max(0, attempt);
  const jittered = exponential / 2 + (exponential / 2) * random();
  return Math.min(Math.round(jittered), policy.maxDelayMs);
}

/** Reason carried by an aborted signal, with a deterministic fallback. */
export function abortReason(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason;
  if (reason === undefined || reason === null) {
    return new Error("The operation was aborted");
  }
  return reason;
}

/** `setTimeout` as a promise that rejects as soon as `signal` aborts. */
export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted === true) {
    return Promise.reject(abortReason(signal));
  }
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal === undefined ? new Error("The operation was aborted") : abortReason(signal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function statusOf(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return null;
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : null;
}

/** Details handed to {@link RetryOptions.onRetry}. */
export interface RetryContext {
  readonly attempt: number;
  readonly error: unknown;
  readonly delayMs: number;
}

/** Tuning knobs for {@link withRetry}. */
export interface RetryOptions {
  policy?: RetryPolicy;
  signal?: AbortSignal;
  shouldRetry?: (error: unknown, attempt: number, policy: RetryPolicy) => boolean;
  retryAfterMs?: (error: unknown) => number | null;
  onRetry?: (context: RetryContext) => void;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  random?: () => number;
}

/**
 * Runs `operation` with bounded retries.
 *
 * By default a failure is retried when it carries a retryable HTTP status or
 * when it carries no status at all (network error, timeout, socket reset).
 * The backoff sleep is aborted immediately when `signal` aborts.
 */
export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const policy = options.policy ?? DEFAULT_RETRY_POLICY;
  const sleep = options.sleep ?? abortableSleep;
  const random = options.random ?? Math.random;
  const signal = options.signal;
  const shouldRetry =
    options.shouldRetry ??
    ((error: unknown, _attempt: number, active: RetryPolicy): boolean => {
      const status = statusOf(error);
      return status === null ? true : isRetryableStatus(status, active);
    });

  for (let attempt = 0; ; attempt += 1) {
    if (signal?.aborted === true) {
      throw abortReason(signal);
    }
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= policy.maxRetries || !shouldRetry(error, attempt, policy)) {
        throw error;
      }
      const retryAfter = options.retryAfterMs?.(error) ?? null;
      const delayMs = backoffDelay(attempt, policy, retryAfter, random);
      options.onRetry?.({ attempt, error, delayMs });
      await sleep(delayMs, signal);
    }
  }
}

const SENSITIVE_QUERY_PARAMS = new Set([
  "access_token",
  "api-key",
  "apikey",
  "authorization",
  "client_secret",
  "id_token",
  "key",
  "password",
  "refresh_token",
  "secret",
  "signature",
  "token",
  "x-amz-credential",
  "x-amz-security-token",
  "x-amz-signature",
]);

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
  "x-amz-security-token",
  "x-api-key",
]);

/**
 * Returns `raw` with credentials stripped: userinfo is dropped and sensitive
 * query parameters are masked. Safe to log.
 */
export function redactUrl(raw: string): string {
  const url = new URL(raw);
  url.username = "";
  url.password = "";
  for (const key of [...new Set(url.searchParams.keys())]) {
    if (SENSITIVE_QUERY_PARAMS.has(key.toLowerCase())) {
      url.searchParams.set(key, "REDACTED");
    }
  }
  return url.toString();
}

/** Returns a copy of `headers` with credential bearing values masked. */
export function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = SENSITIVE_HEADERS.has(key.toLowerCase()) ? "REDACTED" : value;
  }
  return out;
}
