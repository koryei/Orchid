/**
 * Small, dependency-free helpers shared by the chaos suites.
 */

/** True when `signal` exists and has been aborted (kept as a function so TS cannot narrow it). */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted === true;
}

/**
 * Classifies a failed attempt: an abort caused by the caller's signal is
 * terminal (retrying would ignore the caller), while an abort caused by the
 * client's own per-attempt timeout is just another transient failure.
 */
export function abortKind(
  error: unknown,
  signal: AbortSignal | undefined
): "external" | "timeout" | "none" {
  const abortedByCaller = isAborted(signal);
  const abortError =
    error instanceof Error && (error.name === "AbortError" || /abort/i.test(error.message));
  if (abortedByCaller) {
    return "external";
  }
  return abortError ? "timeout" : "none";
}
