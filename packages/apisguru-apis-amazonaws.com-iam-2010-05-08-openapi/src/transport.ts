/**
 * Waits `ms` milliseconds, rejecting immediately when `signal` aborts.
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Reports whether `signal` has been aborted.
 *
 * Kept as a function so callers are not narrowed by an earlier guard: reading
 * `signal.aborted` inline lets the compiler assume it stays false afterwards.
 */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/**
 * Retry delay: honours a numeric or HTTP-date `Retry-After` header (capped at
 * `maxMs`) and falls back to linear backoff.
 */
export function backoffMs(attempt: number, retryAfter: string | null, maxMs: number): number {
  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, maxMs);
    }
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date) && date > Date.now()) {
      return Math.min(date - Date.now(), maxMs);
    }
  }
  return 50 * (attempt + 1);
}

/** Rejects header names or values that could split the HTTP message. */
export function assertSafeHeader(name: string, value: string): void {
  const bad = /[\r\n\0]/;
  if (name.length === 0 || bad.test(name) || bad.test(value)) {
    throw new Error(`Unsafe header: ${name}`);
  }
}

/** Keys that would mutate object prototypes if copied into a plain object. */
export const POLLUTION_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);
