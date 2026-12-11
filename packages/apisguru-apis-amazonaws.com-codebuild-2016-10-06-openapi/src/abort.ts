/**
 * Abort helpers shared by the CodeBuild transport.
 *
 * Wrapping the check in a function keeps the compiler from narrowing an
 * `AbortSignal` to its pre-abort state across an `await`, where the signal can
 * genuinely flip from `false` to `true`.
 */

/** True when `signal` is present and already aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Message used for a caller-initiated abort. */
export const ABORT_MESSAGE = "Request aborted by the caller";
