/** Cancellation helpers shared by the Blogger request pipeline. */

/** Error thrown when a caller's signal is already aborted before dispatch. */
export function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Throw early for an already-cancelled call so no request is sent, and return
 * `true` when the signal is still live.
 */
export function assertNotAborted(signal: AbortSignal | undefined): boolean {
  if (signal?.aborted) {
    throw abortError();
  }
  return signal !== undefined;
}
