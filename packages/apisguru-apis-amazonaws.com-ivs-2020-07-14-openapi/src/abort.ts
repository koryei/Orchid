/**
 * Abort helpers shared by the request loop.
 *
 * `signal.aborted` is read through functions so TypeScript never narrows the
 * property to a literal inside a single scope: the value changes asynchronously
 * while a request is in flight.
 */

/** True when the signal exists and has been aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
