/**
 * True when a caller-provided signal has already been aborted. Exposed as a
 * module-level helper so TypeScript cannot narrow a property read across a
 * long-running request loop.
 */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
