/**
 * Abort helpers shared by the SDK transport.
 *
 * Kept dependency-free so `client.ts` stays zero-dependency while still
 * producing a faithful `AbortError` (the same shape the platform fetch throws)
 * instead of a generic `Error`.
 */

/** A signal that has already been aborted, or undefined. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Builds an `AbortError`-shaped error without relying on DOMException. */
export function makeAbortError(message = "The operation was aborted"): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

/** Throws when the signal is already aborted, before any work is started. */
export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (isAborted(signal)) {
    throw makeAbortError();
  }
}
