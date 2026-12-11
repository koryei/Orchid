/**
 * Transport resilience primitives shared by the SDK, its MCP server and the
 * chaos test-suite: abort-aware sleeping, Retry-After parsing, backoff with a
 * hard cap, and single-flight token refresh.
 */

/** Creates the error thrown when work is cancelled through an AbortSignal. */
export function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Resolves after `ms` milliseconds, rejecting immediately when `signal` aborts.
 * Unlike a bare `setTimeout` this never keeps a cancelled retry alive.
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parses a `Retry-After` header value into milliseconds.
 *
 * Accepts both forms allowed by RFC 9110: delta-seconds (`"3"`, `"0.25"`) and an
 * HTTP-date (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Returns `undefined` when the
 * header is absent or unparseable so callers can fall back to plain backoff.
 */
export function parseRetryAfter(
  header: string | null,
  now: number = Date.now()
): number | undefined {
  if (header === null) {
    return undefined;
  }
  const value = header.trim();
  if (value.length === 0) {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : undefined;
  }
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }
  return Math.max(0, timestamp - now);
}

/**
 * Delay before retry `attempt` (zero-based): the server's `Retry-After` when it
 * is present and sane, otherwise exponential backoff from `baseMs`. Every value
 * is capped at `capMs` so a hostile header can never stall a caller.
 */
export function backoffDelay(
  attempt: number,
  baseMs: number,
  retryAfter: string | null,
  capMs = 2000,
  now: number = Date.now()
): number {
  const honoured = parseRetryAfter(retryAfter, now);
  if (honoured !== undefined) {
    return Math.min(honoured, capMs);
  }
  return Math.min(baseMs * 2 ** attempt, capMs);
}

/**
 * Collapses concurrent callers onto one in-flight promise.
 *
 * Used for OAuth token refresh: a burst of expired-token requests triggers a
 * single refresh, every waiter receives the same result, and a failed refresh is
 * not cached so the next caller can try again.
 */
export class SingleFlight<T> {
  private inflight: Promise<T> | null = null;

  /** True while a task is running. */
  get pending(): boolean {
    return this.inflight !== null;
  }

  /** Runs `task`, or joins the in-flight run when one is already active. */
  run(task: () => Promise<T>): Promise<T> {
    const current = this.inflight;
    if (current !== null) {
      return current;
    }
    const started = Promise.resolve().then(task);
    const tracked = started.finally(() => {
      if (this.inflight === tracked) {
        this.inflight = null;
      }
    });
    this.inflight = tracked;
    return tracked;
  }

  /** Drops the in-flight task so the next caller starts a fresh run. */
  reset(): void {
    this.inflight = null;
  }
}
