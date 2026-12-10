/**
 * Shared mock HTTP transport helper for the Hosted Onboarding SDK test suite.
 * Pure Web Standards only (RequestInit, Response, DOMException).
 */

/** A fetch implementation that never resolves, rejecting with AbortError once the caller's signal aborts. */
export function abortableFetch(): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error("abortableFetch requires an AbortSignal"));
        return;
      }
      if (signal.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    });
  return impl as typeof globalThis.fetch;
}
