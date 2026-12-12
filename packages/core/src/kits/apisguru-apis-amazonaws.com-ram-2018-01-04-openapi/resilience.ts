/**
 * Abort-aware sleep and single-flight token refresh for the RAM SDK.
 *
 * The pieces of the transport story that have to be exactly right under
 * adversarial conditions: an abort that arrives mid-backoff and a burst of
 * concurrent requests that all discover an expired token at the same moment.
 */

function abortReason(signal?: AbortSignal): unknown {
  const reason: unknown = signal?.reason;
  if (reason !== undefined && reason !== null) {
    return reason;
  }
  return new DOMException("The operation was aborted.", "AbortError");
}

/**
 * Sleeps for `ms`, resolving early with a rejection when `signal` aborts.
 *
 * A plain `setTimeout` keeps a retry loop alive long after the caller has given
 * up, which is how aborted requests turn into leaked timers.
 */
export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(abortReason(signal));
      return;
    }
    const cleanup = (): void => {
      signal?.removeEventListener("abort", onAbort);
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      cleanup();
      reject(abortReason(signal));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Refreshes an OAuth-style access token at most once at a time.
 *
 * Concurrent callers that all observe an expired token share a single refresh
 * promise instead of stampeding the authorization server. A rejected refresh is
 * not cached, so the next caller can try again.
 */
export class SingleFlightTokenRefresher {
  private readonly refresh: () => Promise<string>;
  private token: string | null = null;
  private inflight: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Number of times the underlying refresh function actually ran. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Cached token, or `null` when it was never fetched or was invalidated. */
  get current(): string | null {
    return this.token;
  }

  /** Drops the cached token; the next {@link getToken} refreshes. */
  invalidate(): void {
    this.token = null;
  }

  /** Returns a valid token, refreshing at most once across all callers. */
  getToken(force = false): Promise<string> {
    if (force) {
      this.invalidate();
    }
    const cached = this.token;
    if (cached !== null) {
      return Promise.resolve(cached);
    }
    const running = this.inflight;
    if (running !== null) {
      return running;
    }
    this.refreshCount += 1;
    const started = this.refresh()
      .then((value) => {
        this.token = value;
        return value;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = started;
    return started;
  }
}
