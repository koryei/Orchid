/**
 * Abort propagation helper shared by the request loop.
 *
 * An external `AbortSignal` may already be aborted before a request starts
 * (a caller that cancels while credentials are still resolving), and an
 * aborted request must never be retried: retrying would keep the caller
 * waiting after they asked to stop.
 */

/** Wires `controller` to `external`, aborting at once if it is already aborted. */
export function linkAbort(
  controller: AbortController,
  external: AbortSignal | undefined
): () => void {
  if (external === undefined) {
    return () => {};
  }
  if (external.aborted) {
    controller.abort();
    return () => {};
  }
  const forward = (): void => controller.abort();
  external.addEventListener("abort", forward, { once: true });
  return () => external.removeEventListener("abort", forward);
}

/** True when the caller has cancelled the request. */
export function isCancelled(external: AbortSignal | undefined): boolean {
  return external !== undefined && external.aborted;
}
