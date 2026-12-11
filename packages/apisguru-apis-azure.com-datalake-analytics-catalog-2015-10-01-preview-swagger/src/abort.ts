/** Sentinel message used for every caller-initiated abort. */
export const ABORTED = "Request aborted";

/** Narrowing-proof abort check: a call keeps TypeScript from pinning the flag. */
export function aborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/** Wait `ms`, resolving early with an abort error as soon as `signal` fires. */
export function backoff(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(new Error(ABORTED));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error(ABORTED));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
