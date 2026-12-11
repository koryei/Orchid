/**
 * Abort helpers shared by the NotificationHubs SDK transport and its chaos
 * tests: a caller abort and a per-attempt timeout both surface as the Web
 * Standards `AbortError`.
 */

/** Build the standard Web Standards abort error. */
export function abortError(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

/** True when `error` is an abort (caller cancellation or per-attempt timeout). */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * True when the caller signal is aborted.
 *
 * Kept as a function so the compiler never narrows `signal.aborted` to a
 * constant inside the retry loop (the value can change from an event handler).
 */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
