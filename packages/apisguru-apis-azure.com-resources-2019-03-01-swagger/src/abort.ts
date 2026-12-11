/**
 * Abort plumbing shared by every SDK request.
 */

/**
 * Bridge a caller signal onto a per-attempt controller.
 *
 * An already-aborted signal must abort the controller immediately: adding a
 * listener to a settled `AbortSignal` never fires, which would let the request
 * run to completion even though the caller already gave up.
 *
 * Returns a detach function that removes the listener again.
 */
export function linkAbort(signal: AbortSignal | undefined, controller: AbortController): () => void {
  if (signal === undefined) {
    return () => undefined;
  }
  if (signal.aborted) {
    controller.abort();
    return () => undefined;
  }
  const forward = (): void => controller.abort();
  signal.addEventListener("abort", forward, { once: true });
  return () => signal.removeEventListener("abort", forward);
}
