/**
 * Abort plumbing shared by every request attempt.
 *
 * A single attempt is cancelled by whichever comes first: the per-attempt
 * timeout or the caller's own `AbortSignal`. Both are funnelled into one
 * `AbortController` so the fetch call only ever sees one signal, and the
 * listener is always removed again to avoid leaking it across retries.
 */

/** True when a signal exists and has already been aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/** One attempt scope: a controller plus the timeout it owns. */
export interface AttemptScope {
  readonly signal: AbortSignal;
  /** True once the attempt timeout fired (as opposed to a caller abort). */
  timedOut(): boolean;
  /** Clear the timer and detach the forwarded listener. */
  release(): void;
}

/**
 * Start an attempt scope.
 *
 * The caller signal is forwarded, the timer aborts the attempt after
 * `timeoutMs`, and an already aborted caller signal aborts immediately.
 */
export function beginAttempt(timeoutMs: number, callerSignal?: AbortSignal): AttemptScope {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forward = (): void => controller.abort();
  callerSignal?.addEventListener("abort", forward, { once: true });
  if (isAborted(callerSignal)) {
    controller.abort();
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    release: (): void => {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", forward);
    },
  };
}
