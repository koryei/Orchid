/**
 * Abort plumbing shared by the SDK transport: abort detection, abort errors
 * that preserve the caller's reason, and sleeps that give up immediately when
 * the request is cancelled.
 */

/** True when `signal` exists and has already been aborted. */
export function isAborted(signal?: AbortSignal): boolean {
  return signal !== undefined && signal.aborted;
}

/** Error used for every abort, keeping the abort reason when one is present. */
export function abortError(signal?: AbortSignal): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Sleeps for `ms`, rejecting immediately when `signal` aborts first, so a
 * cancelled request never waits out its backoff.
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (isAborted(signal)) {
    return Promise.reject(abortError(signal));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
